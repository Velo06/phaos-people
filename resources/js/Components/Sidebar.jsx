import React from 'react';
import { Link, usePage } from '@inertiajs/react';
import Logo from '@/Components/Logo';

const Sidebar = React.memo(({ authUser }) => {
    const { url } = usePage();
    const role = authUser?.role || 'Collaborateur';
    const { peutValiderAbsences } = usePage().props;

    // Helper pour les liens actifs
    const isActive = (path) => url.startsWith(path);

    const getLinkClass = (path) => `
        flex items-center gap-3 px-3 py-2.5 rounded-lg font-medium text-sm transition-all duration-150
        ${isActive(path)
            ? 'bg-[#EA580C] text-white shadow-sm shadow-sky-900/20 font-semibold'
            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
        }
    `;
    const { est_direction, est_rh, est_chef_hierarchique } = usePage().props;

    const dashboardHref = est_direction
        ? '/dashboard/direction'
        : est_rh
        ? '/dashboard/rh'
        : est_chef_hierarchique
            ? '/dashboard/chef-hierarchique'
            : '/dashboard';
    return (
        <aside
            className="fixed inset-y-0 left-0 w-64 bg-white border-r border-slate-200 h-screen overflow-y-auto flex flex-col justify-between shrink-0 select-none z-30"
            aria-label="Navigation principale"
        >
            <div className="p-4">
                {/* Logo PHAOS PEOPLE en Haut à Gauche */}
                <div className="pb-6 pt-2 border-b border-slate-100 mb-4 px-2">
                    <Logo />
                </div>

                {/* Section rôle dynamique */}
                <div className="px-3 py-1.5 mb-3 rounded bg-[#FFF7ED] border border-sky-100 text-center">
                    <span className="text-[11px] font-bold tracking-wider text-slate-800 uppercase">
                        ESPACE {role.toUpperCase()}
                    </span>
                </div>

                {/* Arborescence de Navigation d'après la maquette */}
                <nav className="space-y-1" aria-label="Menu latéral">
                    <Link href={dashboardHref} className={getLinkClass(dashboardHref)}>
                        <span>Tableau de bord</span>
                    </Link>

                    <Link href="/profil" className={getLinkClass('/profil')}>
                        <span>Profil</span>
                    </Link>

                    {/* Section Onboarding & Academy */}
                    <div className="pt-2">
                        <Link href="/onboarding" className={getLinkClass('/onboarding')}>
                            <span>ONBOARDING</span>
                        </Link>
                    </div>

                    {/* Section Congés */}
                    <div className="pt-2">
                        <Link href="/absences/en-cours" className={getLinkClass('/absences/en-cours')}>
                            <span>Demande d'absence</span>
                        </Link>
                    </div>

                    {peutValiderAbsences && (
                        <div className="pt-2">
                            <Link href={route('absences.validations.index')} className={getLinkClass('/absences/validations')}>
                                <span>Validation des absences</span>
                            </Link>
                        </div>
                    )}
                    {/* Liens spécifiques RH & Direction */}
                    {(role === 'RH') && (
                        <div className="pt-2">
                            <Link href="/collaborateurs" className={getLinkClass('/collaborateurs')}>
                                <span>Collaborateurs</span>
                            </Link>
                            <Link href="/rh/onboarding" className={getLinkClass('/rh/onboarding')}>
                                <span>Documents Onboarding</span>
                            </Link>
                            <Link href="/rh/comptes-collaborateurs" className={getLinkClass('/rh/comptes-collaborateurs')}>
                                <span>Comptes Collaborateurs</span>
                            </Link>
                            <Link href="/rh/parametrage-documents" className={getLinkClass('/rh/parametrage-documents')}>
                                <span>Gestion dossier &agrave; fournir</span>
                            </Link>
                            <Link href="/rh/parametrage-conges" className={getLinkClass('/rh/parametrage-conges')}>
                                <span>Param&eacute;trage cong&eacute;s</span>
                            </Link>
                            <Link href="/rh/documents-entreprise/transmissions" className={getLinkClass('/rh/documents-entreprise/transmissions')}>
                                <span>Transmission documents &agrave; signer</span>
                            </Link>
                        </div>
                    )}

                    {(role === 'RH' || role === 'Direction') && (
                        <div className="pt-2">
                            <Link href="/hr/learning-results" className={getLinkClass('/hr/learning-results')}>
                                <span>Suivi des formations</span>
                            </Link>
                        </div>
                    )}

                    {(role === 'Chef Hiérarchique') && (
                        <div className="pt-2">
                            <Link href="/equipe/mes-collaborateurs" className={getLinkClass('/equipe/mes-collaborateurs')}>
                                <span>&Eacute;quipe</span>
                            </Link>
                        </div>
                    )}

                    {(role === 'Direction') && (
                        <div className="pt-2">
                            <Link href="/direction/comptes-a-valider" className={getLinkClass('/direction/comptes-a-valider')}>
                                <span>Comptes Collaborateurs a valider</span>
                            </Link>
                            <Link href="/direction/documents-a-signer" className={getLinkClass('/direction/documents-a-signer')}>
                                <span>Documents &agrave; signer</span>
                            </Link>
                        </div>
                    )}
                    {(role === 'Administrateur Système') && (
                        <div className="pt-2">
                            <Link href="/admin/circuit-validation" className={getLinkClass('/admin/circuit-validation')}>
                                <span>Circuit de validation</span>
                            </Link>
                        </div>
                    )}
                </nav>
            </div>
        </aside>
    );
});

Sidebar.displayName = 'Sidebar';
export default Sidebar;
