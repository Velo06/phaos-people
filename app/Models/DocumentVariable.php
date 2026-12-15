<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DocumentVariable extends Model
{
    protected $table = 'documents_variables';

    protected $fillable = [
        'id_document',
        'cle',
        'libelle',
        'type',
        'etape',
        'source',
        'valeur',
        'rempli_par',
        'rempli_le',
    ];

    protected $casts = [
        'rempli_le' => 'datetime',
    ];

    public function document()
    {
        return $this->belongsTo(DocumentCollaborateur::class, 'id_document');
    }
}