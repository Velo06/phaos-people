import React from 'react';
import { usePage } from '@inertiajs/react';
import Sidebar from '@/Components/Sidebar';
import Header from '@/Components/Header';
// import '@/css/collaborateur.css';

export default function AuthenticatedLayout({ user, children }) {
    const { props } = usePage();
    const authUser = user || props.auth?.user;

    return (
        <div className="min-h-screen bg-[#F8FAFC]">
            {/* Sidebar fixe à gauche (w-64 = 16rem) */}
            <Sidebar authUser={authUser} />

            {/* Header fixe en haut (h-16 = 4rem), décalé de 16rem à gauche */}
            <Header authUser={authUser} />

            {/* Zone de contenu décalée sous le header et à droite du sidebar */}
            <div className="phaos-main-offset min-h-screen min-w-0">
                <main className="p-6 max-w-7xl mx-auto min-w-0">
                    {children}
                </main>
            </div>
        </div>
    );
}