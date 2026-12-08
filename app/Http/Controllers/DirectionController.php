<?php

namespace App\Http\Controllers;

use App\Models\Utilisateur;
use App\Models\Personnel;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use App\Mail\IdentifiantsCollaborateurMail;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

class DirectionController extends Controller
{
    // Liste des comptes en attente de validation
    public function index()
    {
        // Récupère les utilisateurs non validés avec les relations du personnel
        $utilisateursEnAttente = Utilisateur::with([
                'personnel.departement',
                'personnel.posteActuel',
                'role'
            ])
            ->whereNull('date_validation')
            ->get();

        return Inertia::render('Direction/ComptesAValider', [
            'utilisateursEnAttente' => $utilisateursEnAttente,
        ]);
    }

    // Valider le compte et activer le personnel
    public function valider($id)
    {
        $userConnecte = auth()->user();
        $userConnecte?->loadMissing('role');

        // 1. Vérifier que c'est bien la Direction qui valide le compte
        $roleCode = strtoupper(trim((string) ($userConnecte?->role?->code ?? '')));
        if (!in_array($roleCode, ['DIRECTION', 'DG', 'ADMIN', 'ADMINISTRATEUR'], true)) {
            abort(403, 'Seule la Direction est habilitée à valider un compte collaborateur.');
        }

        $utilisateur = Utilisateur::with('personnel')->findOrFail($id);

        // Éviter un double envoi si le compte est déjà validé
        if (!empty($utilisateur->date_validation)) {
            return back()->with('error', 'Ce compte collaborateur a déjà été validé.');
        }

        // 2. Récupérer l'adresse e-mail du collaborateur (pro en priorité, sinon perso)
        $emailDestinataire = trim((string) (
            $utilisateur->personnel?->email_pro
            ?? $utilisateur->personnel?->email
            ?? ''
        ));

        if ($emailDestinataire === '' || !filter_var($emailDestinataire, FILTER_VALIDATE_EMAIL)) {
            return back()->with('error', 'Impossible de valider et d\'envoyer les identifiants : aucune adresse e-mail valide n\'est renseignée pour ce collaborateur.');
        }

        // 3. Générer le mot de passe temporaire en clair avant hashage
        $motDePasseClair = Str::password(10, true, true, false, false);

        DB::transaction(function () use ($utilisateur, $motDePasseClair) {
            // Mettre à jour le mot de passe et la date de validation dans la table utilisateur
            $utilisateur->update([
                'mdp' => Hash::make($motDePasseClair), // Remplacez par 'password' si votre colonne s'appelle password
                'date_validation' => now(),
            ]);

            // Mettre à jour le statut du personnel à 'actif'
            if ($utilisateur->personnel) {
                $utilisateur->personnel->update([
                    'statut' => 'actif',
                ]);
            }
        });

        // 4. Envoyer immédiatement les identifiants par e-mail via Brevo
        try {
            Mail::to($emailDestinataire)->send(
                new IdentifiantsCollaborateurMail(
                    $utilisateur,
                    $motDePasseClair,
                    route('login')
                )
            );
        } catch (\Throwable $e) {
            report($e);

            return back()->with(
                'error',
                "Le compte de {$utilisateur->login} a été validé, mais l'envoi de l'e-mail via Brevo a échoué : " . $e->getMessage()
            );
        }

        return back()->with(
            'success',
            "Le compte a été validé avec succès, le personnel est désormais actif et ses identifiants ont été envoyés à {$emailDestinataire}."
        );
    }
}
