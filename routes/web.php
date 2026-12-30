<?php

use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use App\Http\Controllers\CollaborateurController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\DirectionController;
use App\Http\Controllers\AbsenceController;
use App\Http\Controllers\ValidationAbsenceController;
use App\Http\Controllers\DossierCollaborateurController;
use App\Http\Controllers\CompteCollaborateurController;
use App\Http\Controllers\OnboardingController;
use App\Http\Controllers\RhOnboardingController;
use App\Http\Controllers\ParametrageDocumentController;
use App\Http\Controllers\EquipeController;
use App\Http\Controllers\Admin\CircuitValidationController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\RhDashboardController;
use App\Http\Controllers\DirectionDashboardController;
use App\Http\Controllers\RhCollaborateurDetailController;
use App\Http\Controllers\ParametrageCongesController;
use App\Http\Controllers\ImportCollaborateursController;
use App\Http\Controllers\ModeleDocumentController;

Route::get('/', function () {
    return redirect()->route('login');
});

Route::middleware(['auth'])->group(function () {
    // Route::get('/dashboard', function () {
    //     return Inertia::render('Dashboard');
    // })->name('dashboard');

    Route::get('/conges/demande', [AbsenceController::class, 'create'])->name('conges.create');
    Route::post('/conges/demande', [AbsenceController::class, 'store'])->name('conges.store');
});

Route::middleware(['auth', 'role:RH'])->group(function () {
    Route::get('/rh/collaborateur/creer', [CollaborateurController::class, 'create'])->name('rh.collaborateur.creer');
    Route::post('/rh/collaborateur', [CollaborateurController::class, 'store'])->name('rh.collaborateur.store');

    // Quick Add AJAX
    Route::post('/rh/quick-add/diplome', [CollaborateurController::class, 'storeDiplomeQuick']);
    Route::post('/rh/quick-add/filiere', [CollaborateurController::class, 'storeFiliereQuick']);
    Route::post('/rh/quick-add/langue', [CollaborateurController::class, 'storeLangueQuick']);
    Route::post('/rh/quick-add/competence', [CollaborateurController::class, 'storeCompetenceQuick']);
});

Route::middleware(['auth', 'role:Direction'])->group(function () {
    Route::post('/dga/collaborateur/{id}/valider', [CollaborateurController::class, 'validerCompte'])->name('dga.collaborateur.valider');
});

Route::middleware(['auth'])->group(function () {
    Route::get('/profil', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::put('/profil/password', [ProfileController::class, 'updatePassword'])->name('profile.password.update');
});

Route::middleware(['auth', 'role:Direction'])->group(function () {
    Route::get('/direction/comptes-a-valider', [DirectionController::class, 'index'])->name('direction.comptes.index');
    Route::post('/direction/comptes/{id}/valider', [DirectionController::class, 'valider'])->name('direction.comptes.valider');
});

Route::middleware(['auth'])->group(function () {
    Route::get('/collaborateurs', [DossierCollaborateurController::class, 'index'])
        ->name('collaborateurs.index');
    Route::get('/collaborateurs/{idPersonnel}/dossier', [DossierCollaborateurController::class, 'show'])
        ->name('collaborateurs.dossier.show');
    Route::post('/collaborateurs/{idPersonnel}/dossier', [DossierCollaborateurController::class, 'store'])
        ->name('collaborateurs.dossier.store');
    Route::post('/collaborateurs/{idPersonnel}/dossier/generer/{idTypeDocument}', [DossierCollaborateurController::class, 'genererDocumentEntreprise'])
        ->name('collaborateurs.dossier.generer');
    Route::post(
        '/collaborateurs/{idPersonnel}/documents/{idDocument}/modifier',
        [DossierCollaborateurController::class, 'modifierDocumentCollaborateur']
    )->name('collaborateurs.documents.modifier');
    Route::get(
        '/collaborateurs/{idPersonnel}/dossier/telecharger',
        [DossierCollaborateurController::class, 'telechargerDossier']
    )->name('collaborateurs.dossier.telecharger');
});


Route::middleware(['auth'])->group(function () {
    Route::get('/rh/parametrage-documents', [ParametrageDocumentController::class, 'index'])
        ->name('rh.parametrage-documents.index');

    // Catégories de documents
    Route::post('/rh/categories-documents', [ParametrageDocumentController::class, 'storeCategorie'])
        ->name('rh.categories-documents.store');
    Route::put('/rh/categories-documents/{id}', [ParametrageDocumentController::class, 'updateCategorie'])
        ->name('rh.categories-documents.update');
    Route::delete('/rh/categories-documents/{id}', [ParametrageDocumentController::class, 'destroyCategorie'])
        ->name('rh.categories-documents.destroy');

    // Types de documents
    Route::post('/rh/types-documents', [ParametrageDocumentController::class, 'storeTypeDocument'])
        ->name('rh.types-documents.store');
    Route::put('/rh/types-documents/{id}', [ParametrageDocumentController::class, 'updateTypeDocument'])
        ->name('rh.types-documents.update');
    Route::delete('/rh/types-documents/{id}', [ParametrageDocumentController::class, 'destroyTypeDocument'])
        ->name('rh.types-documents.destroy');
    Route::get('/rh/comptes-collaborateurs', [CompteCollaborateurController::class, 'index'])
        ->name('rh.comptes.index');
});

Route::middleware(['auth'])->group(function () {
    Route::get('/onboarding', [OnboardingController::class, 'index'])->name('onboarding.index');
    Route::post('/onboarding/etapes/{idEtape}/quizz', [OnboardingController::class, 'soumettreQuizz'])
        ->name('onboarding.quizz.soumettre');
});

Route::middleware(['auth'])->group(function () {
    // Page principale de gestion RH de l'onboarding
    Route::get('/rh/onboarding', [RhOnboardingController::class, 'index'])
        ->name('rh.onboarding.index');

    // Étapes d'onboarding
    Route::post('/rh/onboarding/etapes', [RhOnboardingController::class, 'storeEtape'])
        ->name('rh.onboarding.etapes.store');
    Route::put('/rh/onboarding/etapes/{id}', [RhOnboardingController::class, 'updateEtape'])
        ->name('rh.onboarding.etapes.update');
    Route::delete('/rh/onboarding/etapes/{id}', [RhOnboardingController::class, 'destroyEtape'])
        ->name('rh.onboarding.etapes.destroy');

    // Points / Thématiques (type_docs + liaison document_onboarding + supports support_docs)
    Route::post('/rh/onboarding/etapes/{idEtape}/points', [RhOnboardingController::class, 'storePoint'])
        ->name('rh.onboarding.points.store');
    Route::put('/rh/onboarding/points/{idDocument}', [RhOnboardingController::class, 'updatePoint'])
        ->name('rh.onboarding.points.update');
    Route::delete('/rh/onboarding/points/{idDocument}', [RhOnboardingController::class, 'destroyPoint'])
        ->name('rh.onboarding.points.destroy');

    // Supports individuels (fichier uploadé ou lien externe)
    Route::post('/rh/onboarding/points/{idDocument}/supports', [RhOnboardingController::class, 'storeSupport'])
        ->name('rh.onboarding.supports.store');
    Route::delete('/rh/onboarding/supports/{idSupport}', [RhOnboardingController::class, 'destroySupport'])
        ->name('rh.onboarding.supports.destroy');

    // Questions & Réponses de Quizz (avec duree_secondes)
    Route::post('/rh/onboarding/etapes/{idEtape}/questions', [RhOnboardingController::class, 'storeQuestion'])
        ->name('rh.onboarding.questions.store');
    Route::put('/rh/onboarding/questions/{idQuestion}', [RhOnboardingController::class, 'updateQuestion'])
        ->name('rh.onboarding.questions.update');
    Route::delete('/rh/onboarding/questions/{idQuestion}', [RhOnboardingController::class, 'destroyQuestion'])
        ->name('rh.onboarding.questions.destroy');
});

Route::middleware(['auth'])->group(function () {
    Route::get('/absences/validations', [ValidationAbsenceController::class, 'index'])
        ->name('absences.validations.index');
    Route::post('/absences/validations/{id}/traiter', [ValidationAbsenceController::class, 'traiter'])
        ->name('absences.validations.traiter');
});

Route::middleware(['auth', 'role:Administrateur Système'])->prefix('admin')->name('admin.')->group(function () {
    Route::get('/circuit-validation', [CircuitValidationController::class, 'index'])
        ->name('circuit-validation.index');
    Route::post('/circuit-validation', [CircuitValidationController::class, 'store'])
        ->name('circuit-validation.store');
    Route::put('/circuit-validation/{id}', [CircuitValidationController::class, 'update'])
        ->name('circuit-validation.update');
    Route::delete('/circuit-validation/{id}', [CircuitValidationController::class, 'destroy'])
        ->name('circuit-validation.destroy');
});

Route::middleware(['auth'])->prefix('absences')->name('absences.')->group(function () {
    Route::get('/en-cours', [AbsenceController::class, 'demandesEnCours'])
        ->name('en-cours');
    Route::get('/historique', [AbsenceController::class, 'historiqueDemandes'])
        ->name('historique');
    Route::get('/mes-interims', [AbsenceController::class, 'mesInterims'])
        ->name('mes-interims');
    Route::get('/calendrier', [AbsenceController::class, 'calendrierAbsences'])
        ->name('calendrier');
});

Route::middleware(['auth'])->group(function () {
    Route::get('/equipe/mes-collaborateurs', [EquipeController::class, 'mesCollaborateurs'])
        ->name('equipe.mes-collaborateurs');
});

Route::middleware(['auth'])->group(function () {
    Route::get('/dashboard', [DashboardController::class, 'index'])->name('dashboard');
    Route::get('/dashboard/chef-hierarchique', [DashboardController::class, 'chefHierarchique'])->name('dashboard.chef');
});

Route::middleware(['auth'])->group(function () {

    // Pages de détail hors dashboard
    Route::prefix('equipe')->name('equipe.')->group(function () {
        Route::get('/suivi-onboarding', [EquipeController::class, 'suiviOnboarding'])
            ->name('onboarding');
        Route::get('/taux-absenteisme', [EquipeController::class, 'tauxAbsenteisme'])
            ->name('absenteisme');
    });
});

Route::middleware(['auth'])->group(function () {
    // Dashboard RH
    Route::get('/dashboard/rh', [DashboardController::class, 'rh'])
        ->name('dashboard.rh');

    // Pages de détail RH hors dashboard
    Route::prefix('rh')->name('rh.')->group(function () {
        Route::get('/suivi-onboarding', [RhDashboardController::class, 'suiviOnboarding'])
            ->name('onboarding');
        Route::get('/taux-absenteisme', [RhDashboardController::class, 'tauxAbsenteisme'])
            ->name('absenteisme');
        Route::get('/completude-dossiers', [RhDashboardController::class, 'completudeDossiers'])
            ->name('completude-dossiers');
    });
});

Route::middleware(['auth'])->group(function () {
    // Dashboard Direction
    Route::get('/dashboard/direction', [DashboardController::class, 'direction'])
        ->name('dashboard.direction');

    // Pages de détail Direction hors dashboard
    Route::prefix('direction')->name('direction.')->group(function () {
        Route::get('/suivi-onboarding', [DirectionDashboardController::class, 'suiviOnboarding'])
            ->name('onboarding');
        Route::get('/taux-absenteisme', [DirectionDashboardController::class, 'tauxAbsenteisme'])
            ->name('absenteisme');
    });
});

Route::middleware(['auth'])->group(function () {
    Route::get('/rh/collaborateurs/{id}/detail', [RhCollaborateurDetailController::class, 'show'])
        ->name('rh.collaborateurs.detail');

    Route::put('/rh/collaborateurs/{id}/identite', [RhCollaborateurDetailController::class, 'updateIdentite'])
        ->name('rh.collaborateurs.update.identite');

    Route::put('/rh/collaborateurs/{id}/contacts', [RhCollaborateurDetailController::class, 'updateContacts'])
        ->name('rh.collaborateurs.update.contacts');

    Route::put('/rh/collaborateurs/{id}/carriere', [RhCollaborateurDetailController::class, 'updateCarriere'])
        ->name('rh.collaborateurs.update.carriere');

    Route::put('/rh/collaborateurs/{id}/qualifications', [RhCollaborateurDetailController::class, 'updateQualifications'])
        ->name('rh.collaborateurs.update.qualifications');
});

Route::middleware(['auth'])->group(function () {
    Route::get('/onboarding/supports/{supportId}/telecharger', [OnboardingController::class, 'telechargerSupport'])
    ->name('onboarding.support.telecharger');
});
Route::middleware(['auth', /* middleware ou gate RH */])
    ->prefix('rh/parametrage-conges')
    ->name('rh.parametrage.conges.')
    ->group(function () {
        Route::get('/', [ParametrageCongesController::class, 'index'])->name('index');
        Route::put('/', [ParametrageCongesController::class, 'update'])->name('update');
    });

Route::middleware(['auth', /* votre middleware ou gate RH */])
    ->prefix('rh')
    ->name('rh.')
    ->group(function () {
        Route::post('/collaborateurs/import-csv', [ImportCollaborateursController::class, 'store'])
            ->name('collaborateur.import.csv');
    });
// Route::post('/collaborateurs/{idPersonnel}/documents/{idDocument}/marquer-lu', [DossierCollaborateurController::class, 'marquerLu'])
//     ->name('collaborateurs.documents.marquer-lu');

// Route::post('/collaborateurs/{idPersonnel}/documents/{idDocument}/approuver', [DossierCollaborateurController::class, 'approuver'])
//     ->name('collaborateurs.documents.approuver');
// Route::middleware(['auth'])->group(function () {
//     // Collaborateur : lecture, approbation et téléchargement du document signé
//     Route::post('/collaborateurs/{idPersonnel}/documents/{idDocument}/lu', [DossierCollaborateurController::class, 'marquerLu'])
//         ->name('collaborateur.documents.lu');
    Route::post('/collaborateurs/{idPersonnel}/documents/{idDocument}/approuver', [DossierCollaborateurController::class, 'approuver'])
        ->name('collaborateur.documents.approuver');
    Route::get('/collaborateurs/{idPersonnel}/documents/{idDocument}/telecharger-signe', [DossierCollaborateurController::class, 'telechargerSigne'])
        ->name('collaborateur.documents.telecharger-signe');

//     // RH : transmission à la Direction
//     Route::post('/rh/collaborateurs/{idPersonnel}/documents/{idDocument}/transmettre-direction', [DossierCollaborateurController::class, 'transmettreDirection'])
//         ->name('rh.documents.transmettre-direction');

//     // Direction : enregistrement de la signature et signature du document
//     Route::post('/direction/signature', [DossierCollaborateurController::class, 'enregistrerSignatureDirection'])
//         ->name('direction.signature.store');
//     Route::post('/direction/collaborateurs/{idPersonnel}/documents/{idDocument}/signer', [DossierCollaborateurController::class, 'signerDirection'])
//         ->name('direction.documents.signer');
// });

// Route::get('/direction/documents', [DossierCollaborateurController::class, 'indexDirection'])
//     ->name('direction.documents.index');

Route::get('/rh/modeles-documents/index', [ModeleDocumentController::class, 'index'])->name('rh.modeles-documents.index');
Route::post('/rh/modeles-documents/{idTypeDocument}', [ModeleDocumentController::class, 'store'])->name('rh.modeles-documents.store');
Route::post('/rh/modeles-documents/telecharger', [ModeleDocumentController::class, 'telecharger'])->name('rh.modeles-documents.telecharger');
Route::get('/collaborateurs/{idPersonnel}/documents/{idDocument}/formulaire', [DossierCollaborateurController::class, 'afficherFormulaireDocument'])
    ->name('collaborateur.documents.formulaire');
// RH : Liste centralisée des documents à transmettre à la Direction
Route::get('/rh/documents-entreprise/transmissions', [DossierCollaborateurController::class, 'indexTransmissionsRh'])
    ->name('rh.documents.transmissions');

Route::post('/collaborateurs/{idPersonnel}/documents/{idDocument}/transmettre-direction', [DossierCollaborateurController::class, 'transmettreDirection'])
    ->name('collaborateurs.documents.transmettre-direction');

// Direction : Liste, gestion de la signature et signature des documents
Route::get('/direction/documents-a-signer', [DossierCollaborateurController::class, 'indexDirection'])
    ->name('direction.documents.index');

Route::post('/direction/signature', [DossierCollaborateurController::class, 'enregistrerSignatureDirection'])
    ->name('direction.signature.store');

Route::post('/collaborateurs/{idPersonnel}/documents/{idDocument}/signer-direction', [DossierCollaborateurController::class, 'signerDirection'])
    ->name('direction.documents.signer');

Route::middleware(['auth'])->get('/hr/learning-results', function () {
    return Inertia::render('ResultatsFormation', [ // adaptez le chemin si besoin
        'results' => DB::table('resultats_formation as r')
            ->join('personnel as p', 'p.matricule', '=', 'r.employee_id')
            ->select('r.*', 'p.prenom', 'p.nom')
            ->orderByDesc('r.updated_at')
            ->paginate(25),
    ]);
});

require __DIR__.'/auth.php';
