<?php

namespace App\Http\Controllers;

use App\Models\Resource;
use App\Models\User;
use App\Services\AdminEmailService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class ResourceController extends Controller
{
    public function index(Request $request)
    {
        $search = $request->input('search', '');
        $type = $request->input('type', 'all');

        $query = Resource::query();

        if (!empty($search)) {
            $query->where(function ($q) use ($search) {
                $q->where('title', 'like', "%{$search}%")
                    ->orWhere('scholar', 'like', "%{$search}%");
            });
        }

        if ($type !== 'all') {
            $query->where('type', $type);
        }

        $data = $query->latest()->paginate(20);

        return response()->json($data);
    }

    /**
     * Store an uploaded resource file in Cloudflare R2 (s3 disk) and return its stable media URL.
     */
    private function storeUploadedFile(Request $request): ?string
    {
        if (! $request->hasFile('file')) {
            return null;
        }

        $file = $request->file('file');
        $ext = strtolower($file->getClientOriginalExtension() ?: $file->guessExtension() ?: 'bin');
        $filename = Str::random(40).'.'.$ext;

        Storage::disk('s3')->putFileAs('resources', $file, $filename, [
            'ContentType' => $file->getMimeType() ?: 'application/octet-stream',
        ]);

        $base = rtrim($request->getSchemeAndHttpHost(), '/');
        if (str_starts_with($base, 'http://') && ! preg_match('#^http://(localhost|127\.0\.0\.1)(:\d+)?$#i', $base)) {
            $base = 'https://'.substr($base, 7);
        }

        return $base.'/api/v1/resources/media/'.$filename;
    }

    /**
     * Remove a previously uploaded R2 resource file if the URL points to our media endpoint.
     */
    private function deleteManagedMedia(?string $url): void
    {
        if (! $url || ! preg_match('#/api/v1/resources/media/([A-Za-z0-9._-]+)$#', $url, $matches)) {
            return;
        }

        Storage::disk('s3')->delete('resources/'.$matches[1]);
    }

    /**
     * Redirect requests for uploaded R2 resource files to a fresh presigned URL.
     */
    public function media(string $filename)
    {
        if (! preg_match('/^[A-Za-z0-9._-]+$/', $filename)) {
            abort(404);
        }

        $key = 'resources/'.$filename;
        if (! Storage::disk('s3')->exists($key)) {
            abort(404);
        }

        $signedUrl = Storage::disk('s3')->temporaryUrl($key, now()->addHours(6));

        return redirect()->away($signedUrl, 302);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'scholar' => 'nullable|string|max:255',
            'type' => 'required|in:video,document',
            'url' => 'required_without:file|nullable|url',
            'file' => 'required_without:url|nullable|file|max:102400|mimes:mp4,mov,avi,webm,mkv,pdf,doc,docx,ppt,pptx',
            'duration' => 'nullable|string|max:50',
            'thumbnail' => 'nullable|url',
            'category' => 'nullable|string|max:255',
            'send_email' => 'nullable',
            'email_group' => 'nullable|string|in:all,all_accounts,miftah,rawdha,noor,rawdha_noor,verified,admins',
            'email_subject' => 'nullable|string|max:255',
            'email_body' => 'nullable|string|max:5000',
        ]);

        if ($uploadedUrl = $this->storeUploadedFile($request)) {
            $validated['url'] = $uploadedUrl;
        }
        unset(
            $validated['file'],
            $validated['send_email'],
            $validated['email_group'],
            $validated['email_subject'],
            $validated['email_body']
        );

        $resource = Resource::create($validated);

        $emailQueued = false;
        if ($request->boolean('send_email') && $request->user()) {
            $adminId = $request->user()->id;
            $group = $request->input('email_group') ?: 'all';
            $subject = trim((string) $request->input('email_subject')) ?: "New Video on Irshad: {$resource->title}";
            $scholarLine = $resource->scholar ? " by {$resource->scholar}" : '';
            $body = trim((string) $request->input('email_body'))
                ?: "Assalamu Alaikum,\n\nA new video resource \"{$resource->title}\"{$scholarLine} has just been published in the Irshad Resources library.\n\nWatch it now on Irshad.";
            $frontendUrl = rtrim((string) config('app.frontend_url', 'https://iirshad.com'), '/');
            $ctaUrl = "{$frontendUrl}/resources";
            $resourceId = $resource->id;

            dispatch(function () use ($adminId, $group, $subject, $body, $ctaUrl, $resourceId) {
                try {
                    $admin = User::find($adminId);
                    if (! $admin) {
                        Log::warning('Resource upload email broadcast skipped: admin user not found', [
                            'resource_id' => $resourceId,
                            'admin_id' => $adminId,
                        ]);

                        return;
                    }

                    $campaign = app(AdminEmailService::class)->dispatchBroadcast(
                        $admin,
                        $group,
                        $subject,
                        $body,
                        [],
                        'Watch Video',
                        $ctaUrl,
                        true
                    );

                    Log::info('Resource upload email broadcast completed', [
                        'resource_id' => $resourceId,
                        'campaign_id' => $campaign->id,
                        'sent' => $campaign->sent_count,
                        'skipped' => $campaign->skipped_count,
                        'failed' => $campaign->failed_count,
                        'status' => $campaign->status,
                    ]);
                } catch (\Throwable $e) {
                    Log::error('Resource upload email broadcast failed', [
                        'resource_id' => $resourceId,
                        'error' => $e->getMessage(),
                    ]);
                }
            });

            $emailQueued = true;
        }

        return response()->json([
            'message' => $emailQueued
                ? 'Resource created successfully and email notification queued'
                : 'Resource created successfully',
            'resource' => $resource,
            'email_queued' => $emailQueued,
        ], 201);
    }

    public function update(Request $request, $id)
    {
        $resource = Resource::findOrFail($id);

        $validated = $request->validate([
            'title' => 'sometimes|required|string|max:255',
            'scholar' => 'nullable|string|max:255',
            'type' => 'sometimes|required|in:video,document',
            'url' => 'sometimes|nullable|url',
            'file' => 'nullable|file|max:102400|mimes:mp4,mov,avi,webm,mkv,pdf,doc,docx,ppt,pptx',
            'duration' => 'nullable|string|max:50',
            'thumbnail' => 'nullable|url',
            'category' => 'nullable|string|max:255',
        ]);

        if ($uploadedUrl = $this->storeUploadedFile($request)) {
            $this->deleteManagedMedia($resource->url);
            $validated['url'] = $uploadedUrl;
        }
        unset($validated['file']);

        $resource->update($validated);

        return response()->json([
            'message' => 'Resource updated successfully',
            'resource' => $resource,
        ]);
    }

    public function destroy($id)
    {
        $resource = Resource::findOrFail($id);
        $this->deleteManagedMedia($resource->url);
        $resource->delete();

        return response()->json([
            'message' => 'Resource deleted successfully',
        ]);
    }
}
