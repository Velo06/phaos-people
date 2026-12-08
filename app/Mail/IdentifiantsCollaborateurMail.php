<?php

namespace App\Mail;

use App\Models\Utilisateur;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class IdentifiantsCollaborateurMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public Utilisateur $utilisateur,
        public string $motDePasseClair,
        public string $urlConnexion
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'Activation de votre compte PHAOS PEOPLE - Vos identifiants de connexion',
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.identifiants-collaborateur',
        );
    }
}