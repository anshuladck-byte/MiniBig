import { ArrowRight, ArrowUpRight, MapPin } from 'lucide-react';
import grid from '../assets/college/grid.webp';
import aura from '../assets/college/aura-night.webp';
import './college.css';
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
    alt: 'Festivalgoers beneath a canopy of colourful ribbons and lights at Aura',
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

export function CollegeGuide() {
  return <section id="college" className="college-guide" tabIndex={-1} aria-labelledby="college-title">
    <header className="guide-intro">
      <div>
        <p className="guide-kicker"><MapPin size={14} aria-hidden="true"/> Udyambag, Belagavi</p>
        <h2 id="college-title">Around <em>campus</em></h2>
        <p className="guide-lead">KLS Gogte Institute of Technology opened in 1979. Explore the places, festivals and student projects that shape life here.</p>
      </div>
      <a className="guide-site" href="https://git.edu/">College website <ArrowUpRight size={15}/></a>
    </header>
    <div className="guide-body">
      <section aria-label="Places and festivals">
        <div className="guide-stories">
          {stories.map(story => <article key={story.title}>
            <a href={story.href} className="guide-story-link">
              <div className="guide-image"><img loading="lazy" width={600} height={400} src={story.image} alt={story.alt}/></div>
              <p className="guide-label">{story.category}</p>
              <h3>{story.title}<ArrowUpRight size={20}/></h3>
            </a>
            <p className="guide-story-text">{story.text}</p>
          </article>)}
        </div>
      </section>
      <section className="guide-notes" aria-label="College history and student achievements">
        <article className="guide-history">
          <p className="guide-label">College history</p>
          <h2>Before the first engineering class</h2>
          <p>Karnatak Law Society opened a law college in 1939 and a commerce college in 1954. Local business and industry leaders then made the case for an engineering college in Belagavi.</p>
          <a href="https://git.edu/about-kls-git">Read the college history <ArrowRight size={16}/></a>
        </article>
        <article className="guide-spotlight">
          <p className="guide-label">Student spotlight · 2024</p>
          <h2>First place at Samsung Innovation Campus</h2>
          <p>GIT students Arihant Patil and Aenessa Vaz won a ₹3 lakh scholarship for their wearable device designed to relieve menstrual pain.</p>
          <a href="https://news.samsung.com/in/samsung-semiconductor-india-research-celebrates-young-innovators-and-future-tech-leaders-conducts-a-hackathon-as-part-of-samsung-innovation-campus-programme">Read the award announcement <ArrowUpRight size={16}/></a>
        </article>
      </section>
      <footer className="guide-footer">Photography by <a href="https://git.edu/">KLS GIT</a>. Adapted from the December 2026 college research brief.</footer>
    </div>
  </section>;
}
