<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <title>Vos identifiants PHAOS PEOPLE</title>
</head>
<body style="font-family: Arial, sans-serif; color: #1e293b; line-height: 1.6; background-color: #f8fafc; padding: 20px;">
    <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 24px;">
        <h2 style="color: #004B87; margin-top: 0;">Bienvenue sur PHAOS PEOPLE</h2>

        <p>
            Bonjour <strong>{{ trim(($utilisateur->personnel?->prenom ?? '') . ' ' . ($utilisateur->personnel?->nom ?? '')) ?: $utilisateur->login }}</strong>,
        </p>

        <p>
            Votre compte collaborateur a été validé par la Direction. Voici vos identifiants personnels pour accéder à la plateforme :
        </p>

        <div style="background-color: #f1f5f9; border-left: 4px solid #004B87; padding: 14px 18px; margin: 18px 0; border-radius: 4px;">
            <p style="margin: 4px 0;"><strong>Identifiant (Login) :</strong> {{ $utilisateur->login }}</p>
            <p style="margin: 4px 0;"><strong>Mot de passe temporaire :</strong> {{ $motDePasseClair }}</p>
        </div>

        {{-- <p>
            <a href="{{ $urlConnexion }}" style="display: inline-block; background-color: #004B87; color: #ffffff; text-decoration: none; padding: 10px 20px; border-radius: 6px; font-weight: bold;">
                Se connecter à PHAOS PEOPLE
            </a>
        </p> --}}

        <p style="font-size: 12px; color: #64748b; margin-top: 20px;">
            Pour des raisons de sécurité, veuillez modifier votre mot de passe dès votre première connexion.
        </p>
    </div>
</body>
</html>