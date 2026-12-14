import React, { useState, useEffect, useRef } from 'react';
import { Link } from '@inertiajs/react';

const Header = React.memo(({ authUser }) => {
    const personnel = authUser?.personnel;

    const [menuOpen, setMenuOpen] = useState(false);
    const menuRef = useRef(null);

    // Fermer le menu lorsqu'on clique à l'extérieur
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (menuRef.current && !menuRef.current.contains(event.target)) {
                setMenuOpen(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

    return (
        <header className="fixed top-0 left-64 right-0 h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between z-20 shadow-xs">

            {/* Titre dynamique / Fil d'Ariane */}
            <div className="flex items-center gap-2">
                <h1 className="text-base font-bold text-slate-800">
                    Espace RH & Collaboration
                </h1>
            </div>

            {/* Menu Utilisateur Haut Droit */}
            <div className="flex items-center gap-4">

                <div className="text-right hidden sm:block">
                    <div className="text-xs font-bold text-slate-800">
                        {personnel ? `${personnel.prenom} ${personnel.nom}` : authUser?.login}
                    </div>

                    <div className="text-[11px] text-slate-500">
                        {personnel?.email_pro || 'Adresse email'}
                    </div>
                </div>

                {/* Menu déroulant */}
                <div className="relative" ref={menuRef}>

                    <button
                        type="button"
                        onClick={() => setMenuOpen(!menuOpen)}
                        aria-expanded={menuOpen}
                        aria-label="Ouvrir le menu utilisateur"
                        className="flex items-center gap-2 p-1 rounded-full border border-slate-200 hover:border-sky-500 focus:outline-none transition-all"
                    >
                        <div className="w-8 h-8 rounded-full bg-[#EA580C] text-white flex items-center justify-center font-bold text-xs shadow-xs">
                            {personnel?.prenom?.[0] || 'U'}
                        </div>
                    </button>

                    {/* Menu Déconnexion */}
                    {menuOpen && (
                        <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-slate-100 py-1 z-50">

                            <Link
                                href={route('logout')}
                                method="post"
                                as="button"
                                onClick={() => setMenuOpen(false)}
                                className="w-full text-left px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors flex items-center gap-2"
                            >
                                <svg
                                    className="w-4 h-4"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth="2"
                                        d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                                    />
                                </svg>

                                Se déconnecter
                            </Link>

                        </div>
                    )}
                </div>
            </div>
        </header>
    );
});

Header.displayName = 'Header';

export default Header;