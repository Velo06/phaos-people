<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SupportDoc extends Model
{
    protected $table = 'support_docs';
    public $timestamps = false;
    protected $fillable = [
        'id_document',
        'support'
    ];

    public function document(): BelongsTo
    {
        return $this->belongsTo(DocumentOnboarding::class, 'id_document');
    }
}
