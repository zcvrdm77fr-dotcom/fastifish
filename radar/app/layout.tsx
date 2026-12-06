import type {Metadata} from 'next';
import type {ReactNode} from 'react';
import 'leaflet/dist/leaflet.css';
import './globals.css';
export const metadata:Metadata={title:'AI-Syöntitutka & Kalapäiväkirja 2.0 | FastFishin',description:'Lajikohtainen syönti-indeksi, ottivieheet ja oma saalispäiväkirja Suomen vesille.'};
export default function Layout({children}:{children:ReactNode}){return <html lang="fi"><body>{children}</body></html>;}
