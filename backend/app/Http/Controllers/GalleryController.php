<?php

namespace App\Http\Controllers;

use App\Models\GalleryImage;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class GalleryController extends Controller
{
    /**
     * Public listing of active gallery slides for the landing page.
     */
    public function index()
    {
        $images = GalleryImage::where('is_active', true)
            ->orderBy('sort_order')
            ->orderByDesc('id')
            ->get();

        return response()->json(['data' => $images]);
    }

    /**
     * Admin listing of all gallery slides (active & hidden).
     */
    public function adminIndex()
    {
        $images = GalleryImage::orderBy('sort_order')
            ->orderByDesc('id')
            ->get();

        return response()->json(['data' => $images]);
    }

    /**
     * Store uploaded image in Cloudflare R2 (s3 disk) and return its stable media URL.
     */
    private function storeUploadedImage(Request $request): ?string
    {
        if (! $request->hasFile('image')) {
            return null;
        }

        $file = $request->file('image');
        $ext = strtolower($file->getClientOriginalExtension() ?: $file->guessExtension() ?: 'jpg');
        $filename = Str::random(40).'.'.$ext;

        Storage::disk('s3')->putFileAs('gallery', $file, $filename, [
            'ContentType' => $file->getMimeType() ?: 'image/jpeg',
        ]);

        $base = rtrim($request->getSchemeAndHttpHost(), '/');
        if (str_starts_with($base, 'http://') && ! preg_match('#^http://(localhost|127\.0\.0\.1)(:\d+)?$#i', $base)) {
            $base = 'https://'.substr($base, 7);
        }

        return $base.'/api/v1/gallery/media/'.$filename;
    }

    private function deleteManagedMedia(?string $url): void
    {
        if (! $url || ! preg_match('#/api/v1/gallery/media/([A-Za-z0-9._-]+)$#', $url, $matches)) {
            return;
        }

        Storage::disk('s3')->delete('gallery/'.$matches[1]);
    }

    /**
     * Serve uploaded gallery images directly with long-lived browser caching.
     */
    public function media(string $filename)
    {
        if (! preg_match('/^[A-Za-z0-9._-]+$/', $filename)) {
            abort(404);
        }

        $key = 'gallery/'.$filename;
        if (! Storage::disk('s3')->exists($key)) {
            abort(404);
        }

        $mime = Storage::disk('s3')->mimeType($key) ?: 'image/jpeg';
        $contents = Storage::disk('s3')->get($key);

        return response($contents, 200, [
            'Content-Type' => $mime,
            'Cache-Control' => 'public, max-age=86400',
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'title' => 'nullable|string|max:255',
            'caption' => 'nullable|string|max:1000',
            'badge' => 'nullable|string|max:80',
            'image' => 'required_without:image_url|nullable|image|max:10240|mimes:jpg,jpeg,png,webp,gif',
            'image_url' => 'required_without:image|nullable|url',
            'sort_order' => 'nullable|integer|min:0|max:9999',
            'is_active' => 'nullable|boolean',
        ]);

        if ($uploadedUrl = $this->storeUploadedImage($request)) {
            $validated['image_url'] = $uploadedUrl;
        }
        unset($validated['image']);

        $validated['sort_order'] = $validated['sort_order'] ?? 0;
        $validated['is_active'] = $request->has('is_active') ? $request->boolean('is_active') : true;

        $galleryImage = GalleryImage::create($validated);

        return response()->json([
            'message' => 'Gallery image uploaded successfully',
            'data' => $galleryImage,
        ], 201);
    }

    public function update(Request $request, $id)
    {
        $galleryImage = GalleryImage::findOrFail($id);

        $validated = $request->validate([
            'title' => 'nullable|string|max:255',
            'caption' => 'nullable|string|max:1000',
            'badge' => 'nullable|string|max:80',
            'image' => 'nullable|image|max:10240|mimes:jpg,jpeg,png,webp,gif',
            'image_url' => 'sometimes|nullable|url',
            'sort_order' => 'nullable|integer|min:0|max:9999',
            'is_active' => 'nullable|boolean',
        ]);

        if ($uploadedUrl = $this->storeUploadedImage($request)) {
            $this->deleteManagedMedia($galleryImage->image_url);
            $validated['image_url'] = $uploadedUrl;
        }
        unset($validated['image']);

        if ($request->has('is_active')) {
            $validated['is_active'] = $request->boolean('is_active');
        }

        $galleryImage->update($validated);

        return response()->json([
            'message' => 'Gallery image updated successfully',
            'data' => $galleryImage,
        ]);
    }

    public function destroy($id)
    {
        $galleryImage = GalleryImage::findOrFail($id);
        $this->deleteManagedMedia($galleryImage->image_url);
        $galleryImage->delete();

        return response()->json([
            'message' => 'Gallery image deleted successfully',
        ]);
    }
}
