import { Link } from 'react-router-dom';
import skyline from '../../assets/college/skyline.webp';
import { ReactNode } from 'react';
import { GraduationCap } from 'lucide-react';

export function AccountLayout({title, subtitle, children}: {title: string; subtitle: string; children: ReactNode}) {
  return <main className="grid min-h-dvh place-items-center bg-campus-cream p-4 text-campus-navy sm:p-8">
    <div className="grid w-full max-w-md overflow-hidden rounded-3xl border border-campus-sand bg-white shadow-xl shadow-campus-navy/5 lg:max-w-5xl lg:grid-cols-2">
      <aside className="relative flex flex-col overflow-hidden bg-campus-navy p-5 text-white lg:min-h-[550px] lg:p-10">
        <img src={skyline} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-campus-navy/90 via-campus-navy/80 to-campus-navy/35" />
        <div className="relative flex items-center gap-3 text-xl font-extrabold tracking-tight">
          <span className="rounded-xl bg-campus-green p-2"><GraduationCap aria-hidden="true" /></span>Campus
        </div>
        <div className="relative z-10 my-auto hidden pb-44 pt-12 lg:block">
          <h2 className="text-4xl font-extrabold leading-tight tracking-tight">Your campus,<br/><span className="text-[#ffdc97]">between classes.</span></h2>
          <p className="mt-4 max-w-xs leading-relaxed text-campus-mist">Share a ride, find a home-cooked meal or offer your skills to another student.</p>
        </div>
        <Link to="/college" className="relative mt-3 w-fit text-sm font-bold text-white underline decoration-white/60 underline-offset-4">About KLS GIT</Link>
      </aside>
      <section className="my-auto px-6 py-7 sm:p-10 lg:px-12">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
        <p className="mb-6 mt-2 text-sm text-campus-navy/75">{subtitle}</p>
        {children}
      </section>
    </div>
  </main>;
}
