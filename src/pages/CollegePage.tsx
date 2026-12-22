import { ArrowLeft, ArrowUpRight, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import campus from '../assets/college/campus.webp';
import grid from '../assets/college/grid.webp';
import aura from '../assets/college/aura.webp';
import avalanche from '../assets/college/avalanche.webp';

const stories = [
  {
    title: 'Inside KLS GRID',
    category: 'Research & enterprise',
    image: grid,
    alt: 'Entrance to the KLS GRID incubator',
    text: 'Students, faculty and founders share this on-campus incubator. Its centres support work in AI computing, electric vehicles and manufacturing, with mentors to help teams develop their prototypes.',
    href: 'https://git.edu/grid',
  },
  {
    title: 'Aura',
    category: 'Arts & culture',
    image: aura,
    alt: 'A display of hand-painted portraits at Aura',
    text: 'Students run the annual cultural festival, from designing the stage to performing on it. Music, dance and theatre bring students from different departments together.',
    href: 'https://git.edu/campus-life/aura',
  },
  {
    title: 'Avalanche',
    category: 'Technology',
    image: avalanche,
    alt: 'A student seated at a flight simulator with three screens',
    text: 'At GIT’s annual technical festival, teams meet for hackathons, present papers and demonstrate projects to engineers and fellow students.',
    href: 'https://git.edu/campus-life/avalanche',
  },
];

export function CollegePage() {
  const { student, loading } = useAuth();
  return <main className="min-h-screen bg-[#faf8f1] text-campus-navy">
    <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-8">
      <header className="flex items-center justify-between gap-4 py-4 sm:py-6">
        <Link to={student || loading ? '/' : '/login'} className="inline-flex items-center gap-2 py-2 text-sm font-bold"><ArrowLeft size={16}/> {student || loading ? 'Campus dashboard' : 'Campus sign in'}</Link>
        <a href="https://git.edu/" className="inline-flex items-center gap-1 py-2 text-sm font-semibold">College website <ArrowUpRight size={16}/></a>
      </header>

      <section className="relative isolate flex min-h-[23rem] items-end overflow-hidden rounded-3xl bg-campus-navy p-6 text-white sm:min-h-[29rem] sm:p-12">
        <img src={campus} width={1368} height={768} alt="Aerial view of the tree-lined GIT campus in Udyambag" className="absolute inset-0 -z-20 h-full w-full object-cover"/>
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0d202a] via-[#0d202a]/45 to-transparent"/>
        <div>
          <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#ffdc97]"><MapPin size={16}/> Belagavi, Karnataka</p>
          <h1 className="max-w-3xl font-serif text-4xl leading-tight sm:text-6xl">KLS Gogte Institute<br/>of Technology</h1>
          <p className="mt-4 text-sm text-white/90">Jnana Ganga campus, Udyambag</p>
        </div>
      </section>

      <section className="grid items-center gap-6 border-b border-campus-sand py-9 sm:py-12 md:grid-cols-[1fr_2fr] md:gap-14">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.16em] text-campus-green">Established</p>
          <p className="font-serif text-7xl leading-none text-campus-green">1979</p>
        </div>
        <div className="max-w-2xl">
          <h2 className="font-serif text-3xl">Engineering comes to Belagavi</h2>
          <p className="my-3 leading-relaxed">Karnatak Law Society had already opened law and commerce colleges in the city when local businesses called for an engineering college. GIT opened in 1979. Today, the institute counts more than 30,000 alumni.</p>
          <a className="text-sm font-bold text-campus-green underline underline-offset-4" href="https://git.edu/about-kls-git">Read the college history</a>
        </div>
      </section>

      <section className="py-9 sm:py-12">
        <h2 className="mb-5 font-serif text-3xl sm:text-4xl">Around campus</h2>
        <div className="grid gap-7 md:grid-cols-3 md:gap-5">
          {stories.map(story => <article key={story.title}>
            <a href={story.href} className="group block rounded-xl">
              <div className="aspect-[3/2] overflow-hidden rounded-xl">
                <img loading="lazy" width={600} height={400} src={story.image} alt={story.alt} className="h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-105"/>
              </div>
              <p className="mt-4 text-xs font-bold uppercase tracking-widest text-campus-green">{story.category}</p>
              <h3 className="mt-1 flex items-center gap-1 font-serif text-2xl group-hover:underline">{story.title}<ArrowUpRight size={16}/></h3>
            </a>
            <p className="mt-2 text-sm leading-relaxed">{story.text}</p>
          </article>)}
        </div>
      </section>

      <section className="grid gap-5 rounded-2xl bg-[#183d36] p-6 text-white sm:p-9 md:grid-cols-[1fr_2fr]">
        <h2 className="font-serif text-3xl text-[#ffdc97]">Student spotlight</h2>
        <div>
          <h3 className="text-xl font-bold">First place at Samsung Innovation Campus</h3>
          <p className="my-3 leading-relaxed">In 2024, GIT students Arihant Patil and Aenessa Vaz won a ₹3 lakh scholarship for a wearable device designed to relieve menstrual pain.</p>
          <a className="text-sm font-semibold underline underline-offset-4" href="https://news.samsung.com/in/samsung-semiconductor-india-research-celebrates-young-innovators-and-future-tech-leaders-conducts-a-hackathon-as-part-of-samsung-innovation-campus-programme">Read Samsung’s award announcement</a>
        </div>
      </section>
      <footer className="mt-6 text-xs leading-relaxed text-campus-navy/75">Campus photography from <a href="https://git.edu/" className="underline">KLS GIT</a>. Adapted from the December 2026 college research brief.</footer>
    </div>
  </main>;
}
