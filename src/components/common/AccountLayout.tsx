import skyline from '../../assets/college/skyline.webp';
import { ReactNode } from 'react';
import { GraduationCap } from 'lucide-react';

export function AccountLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <main className="account-page">
      <div className="account-panel">
        <section className="account-form">
          <div>
            <h1 className="page-title">{title}</h1>
            <p className="account-subtitle">{subtitle}</p>
            {children}
          </div>
        </section>
        <aside className="account-promo">
          <img src={skyline} alt="" className="account-photo" />
          <div className="account-brand">
            <span className="rounded-lg bg-campus-green p-2 text-white"><GraduationCap aria-hidden="true" /></span>
            Campus
          </div>
          <div>
            <p className="account-tagline">Your campus, between classes.</p>
            <p className="account-intro">Share a ride, find a home-cooked meal or offer your skills to another student.</p>
          </div>
        </aside>
      </div>
    </main>
  );
}
