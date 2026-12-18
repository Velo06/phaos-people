<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Personnel extends Model
{
    protected $table = 'personnel';
    public $timestamps = false; // Géré manuellement avec date_heure_creation_dossier

    protected $fillable = [
        'nom', 'prenom', 'date_naissance', 'lieu_naissance',
        'adresse_principale', 'adresse_secondaire', 'CIN',
        'faite_a', 'faite_le', 'sexe', 'id_situation_matrimoiniale',
        'id_poste_actuel', 'id_chef_hierarchique', 'id_departement',
        'matricule', 'contact', 'email', 'contact_pro', 'email_pro',
        'nbr_pers_charge', 'statut', 'date_entree', 'signature'
    ];

    // Relations
    public function posteActuel(): BelongsTo
    {
        return $this->belongsTo(Poste::class, 'id_poste_actuel');
    }

    public function departement(): BelongsTo
    {
        return $this->belongsTo(Departement::class, 'id_departement');
    }

    public function chefHierarchique(): BelongsTo
    {
        return $this->belongsTo(Personnel::class, 'id_chef_hierarchique');
    }

    public function subalternes(): HasMany
    {
        return $this->hasMany(Personnel::class, 'id_chef_hierarchique');
    }

    public function utilisateur(): HasOne
    {
        return $this->hasOne(Utilisateur::class, 'id_personnel');
    }

    public function diplomes(): HasMany
    {
        return $this->hasMany(DiplomeCollaborateur::class, 'id_personnel');
    }

    public function competences(): HasMany
    {
        return $this->hasMany(CompetenceCollaborateur::class, 'id_personnel');
    }

    public function langues(): HasMany
    {
        return $this->hasMany(LangueCollaborateur::class, 'id_personnel');
    }

    public function documents(): HasMany
    {
        return $this->hasMany(DocumentCollaborateur::class, 'id_personnel');
    }

    public function situationMatrimoniale(): BelongsTo
    {
        return $this->belongsTo(SituationMatrimoniale::class, 'id_situation_matrimoiniale');
    }

    public function historiqueContrats(): HasMany
    {
        return $this->hasMany(HistoriqueContrat::class, 'id_personnel');
    }

    public function historiquePostes(): HasMany
    {
        return $this->hasMany(HistoriquePoste::class, 'id_personnel');
    }

    public function contactsUrgence(): HasMany
    {
        return $this->hasMany(ContactUrgence::class, 'id_personnel');
    }

    // Le supérieur hiérarchique direct du collaborateur
    public function superieur()
    {
        return $this->belongsTo(Personnel::class, 'id_chef_hierarchique');
    }

    // Les collaborateurs rattachés à ce supérieur hiérarchique
    public function subordonnes()
    {
        return $this->hasMany(Personnel::class, 'id_chef_hierarchique');
    }

    public function soldesConges():HasMany {
        return $this->hasMany(SoldeConge::class, 'id_personnel');
    }

    public function demandesAbsences():HasMany {
        return $this->hasMany(DemandeAbsence::class, 'id_personnel');
    }

    public function onboarding():HasMany {
        return $this->hasMany(OnboardingCollaborateur::class, 'id_personnel');
    }
}
