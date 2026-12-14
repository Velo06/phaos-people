<?php

namespace App\Services;

use Illuminate\Support\Facades\File;

class ParametresCongesService
{
    public function cheminFichier(): string
    {
        return storage_path('app/conges_parametres.json');
    }

    public function lire(): array
    {
        $defauts = [
            'solde_initial' => (float) config('conges.solde_initial', 0),
            'anciennete_minimale_mois' => (int) config('conges.anciennete_minimale_mois', 12),
            'acquisition_mensuelle' => (float) config('conges.acquisition_mensuelle', 2.5),
            'plafond_annuel' => (float) config('conges.plafond_annuel', 30),
            'delais_prevenance' => config('conges.delais_prevenance', []),
        ];

        $chemin = $this->cheminFichier();

        if (!File::exists($chemin)) {
            return $defauts;
        }

        $contenu = File::get($chemin);
        $decode = json_decode($contenu, true);

        if (!is_array($decode)) {
            return $defauts;
        }

        return [
            'solde_initial' => isset($decode['solde_initial'])
                ? (float) $decode['solde_initial']
                : $defauts['solde_initial'],
            'anciennete_minimale_mois' => isset($decode['anciennete_minimale_mois'])
                ? (int) $decode['anciennete_minimale_mois']
                : $defauts['anciennete_minimale_mois'],
            'acquisition_mensuelle' => isset($decode['acquisition_mensuelle'])
                ? (float) $decode['acquisition_mensuelle']
                : $defauts['acquisition_mensuelle'],
            'plafond_annuel' => isset($decode['plafond_annuel'])
                ? (float) $decode['plafond_annuel']
                : $defauts['plafond_annuel'],
            'delais_prevenance' => is_array($decode['delais_prevenance'] ?? null)
                ? $decode['delais_prevenance']
                : $defauts['delais_prevenance'],
        ];
    }

    public function enregistrer(array $donnees): array
    {
        $delaisNettoyes = collect($donnees['delais_prevenance'] ?? [])
            ->map(function ($item) {
                return [
                    'max_jours' => (float) $item['max_jours'],
                    'preavis_jours' => (int) $item['preavis_jours'],
                    'label' => trim((string) ($item['label'] ?? '')),
                ];
            })
            ->sortBy('max_jours')
            ->values()
            ->all();

        $payload = [
            'solde_initial' => (float) ($donnees['solde_initial'] ?? 0),
            'anciennete_minimale_mois' => (int) ($donnees['anciennete_minimale_mois'] ?? 12),
            'acquisition_mensuelle' => (float) $donnees['acquisition_mensuelle'],
            'plafond_annuel' => (float) $donnees['plafond_annuel'] ?? ($donnees['acquisition_mensuelle'] * 12),
            'delais_prevenance' => $delaisNettoyes,
        ];

        $chemin = $this->cheminFichier();
        File::ensureDirectoryExists(dirname($chemin));

        $json = json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
        File::put($chemin, $json . PHP_EOL, true);

        return $payload;
    }

    public function delaiPrevenanceRequis(float $joursDemandes): int
{
    $params = $this->lire();
    $tranches = collect($params['delais_prevenance'] ?? [])
        ->sortBy('max_jours')
        ->values();

    foreach ($tranches as $tranche) {
        if ($joursDemandes <= (float) ($tranche['max_jours'] ?? 0)) {
            return (int) ($tranche['preavis_jours'] ?? 0);
        }
    }

    $derniere = $tranches->last();
    return (int) ($derniere['preavis_jours'] ?? 0);
}

    public function verifierAncienneteConge($personnel, \Carbon\Carbon $dateDebut): array
    {
        $params = $this->lire();
        $moisRequis = (int) ($params['anciennete_minimale_mois'] ?? 12);

        if ($moisRequis <= 0 || empty($personnel->date_entree)) {
            return [
                'eligible' => !empty($personnel->date_entree) || $moisRequis <= 0,
                'date_ouverture' => null,
                'mois_requis' => $moisRequis,
            ];
        }

        $dateEntree = \Carbon\Carbon::parse($personnel->date_entree)->startOfDay();
        $dateOuverture = $dateEntree->copy()->addMonthsNoOverflow($moisRequis);

        return [
            'eligible' => $dateDebut->copy()->startOfDay()->greaterThanOrEqualTo($dateOuverture),
            'date_ouverture' => $dateOuverture->toDateString(),
            'mois_requis' => $moisRequis,
        ];
    }
}