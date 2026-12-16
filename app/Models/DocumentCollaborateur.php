<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DocumentCollaborateur extends Model
{
    protected $table = 'document_collaborateur';
    public $timestamps = false;

    protected $fillable = [
        'id_personnel',
        'id_type_document',
        'chemin_fichier',
        'date_soumission',
        'observation',
        'date_lecture',
        'date_approbation',
        'statut_circuit',
        'date_lecture',
        'date_approbation',
        'date_transmission_direction',
        'date_signature_direction',
        'id_signataire_direction',
        'fichier_signe',
    ];

    public function typeDocument()
    {
        return $this->belongsTo(TypeDocument::class, 'id_type_document');
    }

    public function variables()
    {
        return $this->hasMany(DocumentVariable::class, 'id_document')->orderBy('id');
    }

    public function personnel()
    {
        return $this->belongsTo(Personnel::class, 'id_personnel');
    }

    public function signataireDirection()
    {
        return $this->belongsTo(Personnel::class, 'id_signataire_direction');
    }
}
