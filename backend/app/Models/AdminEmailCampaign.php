<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AdminEmailCampaign extends Model
{
    protected $guarded = [];

    protected $casts = [
        'custom_emails' => 'array',
        'also_notify_in_app' => 'boolean',
    ];

    public function admin()
    {
        return $this->belongsTo(User::class, 'admin_id');
    }

    public function basket()
    {
        return $this->belongsTo(Basket::class);
    }
}
