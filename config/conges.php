<?php

return [
    // Solde initial à la création d'un collaborateur
    'solde_initial' => 0,

    // Ancienneté minimale (en mois) avant de pouvoir poser / prendre des congés
    'anciennete_minimale_mois' => 12,

    // Paramètres d'acquisition annuelle (modifiable par le RH)
    'acquisition_mensuelle' => 2.5,
    'plafond_annuel' => 30,

    // Règles de délai de prévenance (en jours calendaires avant date_debut)
    'delais_prevenance' => [
        [
            'max_jours' => 1.99, // moins de 2 jours
            'preavis_jours' => 7,
            'label' => '1 semaine à l’avance pour un congé de moins de 2 jours',
        ],
        [
            'max_jours' => 5, // 2 à 5 jours
            'preavis_jours' => 30,
            'label' => '1 mois à l’avance pour un congé de 2 à 5 jours',
        ],
        [
            'max_jours' => 15, // plus de 5 à 15 jours
            'preavis_jours' => 90,
            'label' => '3 mois à l’avance pour un congé de 5 à 15 jours',
        ],
        [
            'max_jours' => 999, // plus de 15 jours
            'preavis_jours' => 180,
            'label' => '6 mois à l’avance pour un congé de plus de 15 jours',
        ],
    ],
];