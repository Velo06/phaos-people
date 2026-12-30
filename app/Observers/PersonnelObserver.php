<?php

namespace App\Observers;

use App\Jobs\NotifyAcademy;
use App\Models\Personnel;

class PersonnelObserver
{
    private const EXCLUS = ['PHAOS-0001', 'PHAOS-0002', 'PHAOS-0003', 'PHAOS-0004'];

    public function created(Personnel $p): void
    {
        $this->notify('employee.created', $p);
    }

    public function updated(Personnel $p): void
    {
        if ($p->wasChanged(['prenom', 'nom', 'email_pro', 'statut', 'id_departement', 'date_entree'])) {
            $this->notify('employee.updated', $p);
        }
    }

    private function notify(string $event, Personnel $p): void
    {
        if ($p->matricule && $p->email_pro && !in_array($p->matricule, self::EXCLUS, true)) {
            NotifyAcademy::dispatch($event, $p->matricule)->afterCommit();
        }
    }
}
