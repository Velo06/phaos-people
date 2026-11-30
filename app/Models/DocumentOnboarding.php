<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Model;

class DocumentOnboarding extends Model
{
    protected $table = 'document_onboarding';
    public $timestamps = false;
    protected $fillable = [
        'id_type',
        'id_etape',
    ];

    public function typeDoc(): BelongsTo
    {
        return $this->belongsTo(TypeDoc::class, 'id_type');
    }

    public function etape(): BelongsTo
    {
        return $this->belongsTo(EtapeOnboarding::class, 'id_etape');
    }

    public function supports(): HasMany
    {
        return $this->hasMany(SupportDoc::class, 'id_document');
    }
}
