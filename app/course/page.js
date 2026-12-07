import Image from 'next/image';
import Link from 'next/link';
import HomeHeader from '../components/HomeHeader';
import PricingBackdrop from '../components/PricingBackdrop';
import { azureGroups, azureServices, courseParts, scalingExperiments } from './curriculum';
import styles from './course.module.css';

export const metadata = {
  title: 'AI Engineering & System Design Course | Beyond Marks Online',
  description: 'Explore a 24-module, project-based syllabus. Build an AI Study Workspace with Codex, the OpenAI API, and Microsoft Azure.',
};

const certificate = '/course/certificate-demo.webp';
const modules = courseParts.flatMap(part => part.modules);
const topicCount = modules.reduce((count, module) => count + module.concepts.length, 0);

function ModuleTable({ part }) {
  const columns = ['Module', 'Concepts', 'Codex project', 'Azure services', 'What you demonstrate'];
  return <div className={styles.tableFrame}>
    <table className={styles.moduleTable} role="table" aria-labelledby={`${part.id}-title`}>
      <thead role="rowgroup"><tr role="row">
        {columns.map(column => <th role="columnheader" scope="col" key={column}>{column}</th>)}
      </tr></thead>
      <tbody role="rowgroup">
        {part.modules.map(module => {
          const number = modules.indexOf(module) + 1;
          return <tr key={module.title} id={`module-${number}`} role="row">
            <th scope="row" role="rowheader"><span className={styles.moduleNumber}>Module {String(number).padStart(2, '0')}</span>{module.title}</th>
            <td role="cell"><span className={styles.mobileLabel} aria-hidden="true">Concepts</span><ul className={styles.concepts}>
              {module.concepts.map(concept => <li key={concept}>{concept}</li>)}
            </ul></td>
            <td role="cell"><span className={styles.mobileLabel} aria-hidden="true">Codex project</span><strong className={styles.projectName}>{module.project[0]}</strong><p>{module.project[1]}</p>
              {number === 12 && <a className={styles.inlineLink} href="#scaling-lab">See the scaling experiment <span aria-hidden="true">↗</span></a>}
            </td>
            <td role="cell"><span className={styles.mobileLabel} aria-hidden="true">Azure services</span><ul className={styles.serviceLinks}>
              {module.services.map(service => <li key={service}><a href={`#azure-${service}`}>{azureServices[service][0]}</a></li>)}
            </ul></td>
            <td role="cell"><span className={styles.mobileLabel} aria-hidden="true">What you demonstrate</span><p>{module.demo}</p></td>
          </tr>;
        })}
      </tbody>
    </table>
  </div>;
}

export default function CoursePage() {
  return <div className={styles.page}>
    <HomeHeader currentPage="/course" />
    <main>
      <header className={styles.hero}>
        <PricingBackdrop />
        <div className={`${styles.wrap} ${styles.heroGrid}`}>
          <div>
            <Link className={styles.brand} href="/">Beyond Marks Online</Link>
            <h1>AI Engineering <em>&amp; System Design</em></h1>
            <p className={styles.intro}>Build an AI Study Workspace from your first API call to a production recovery exercise. Write and test it with Codex, connect the OpenAI API, and run it on Microsoft Azure.</p>
            <div className={styles.actions}>
              <a className={styles.primary} href="#syllabus">Explore syllabus <span aria-hidden="true">↓</span></a>
              <Link className={styles.secondary} href="/pricing">View Academy plans <span aria-hidden="true">↗</span></Link>
            </div>
          </div>
          <aside className={styles.courseCard} aria-label="Course at a glance">
            <h2>AI Study Workspace</h2>
            <p>One project grows through the course, from chat and lesson media to private storage, credits, scaling, and recovery.</p>
            <dl>
              <div><dt>Modules</dt><dd>{modules.length}</dd></div>
              <div><dt>Concepts</dt><dd>{topicCount}</dd></div>
              <div><dt>Projects</dt><dd>{modules.length}</dd></div>
            </dl>
          </aside>
        </div>
      </header>
      <nav className={`${styles.wrap} ${styles.sectionNav}`} aria-label="Course sections">
        <a href="#certificate">Certificate demo</a>
        {courseParts.map(part => <a href={`#${part.id}`} key={part.id}>{part.label}</a>)}
        <a href="#azure">Azure services</a>
      </nav>
      <div className={styles.wrap}>
        <section className={styles.certificateDemo} id="certificate" aria-labelledby="certificate-title">
          <div>
            <h2 id="certificate-title">Certificate demo</h2>
            <p>Sample completion certificate for System Design and AI Engineer.</p>
            <a className={styles.inlineLink} href={certificate}>View full-size certificate <span aria-hidden="true">↗</span></a>
          </div>
          <Image src={certificate}
            alt="Green-and-gold Beyond Marks AI Academy certificate of completion presented to Student. Certificate ID: DEMO."
            width={1536} height={1024} sizes="(max-width: 700px) 93vw, 640px" />
        </section>
        <div className={styles.syllabusIntro} id="syllabus">
          <h2>Course syllabus</h2>
          <p>Each module pairs a build with an experiment and a result you can explain. The syllabus outlines planned projects, with shared Azure labs and model access where available.</p>
        </div>
        {courseParts.map((part, index) => <section key={part.id} id={part.id} className={styles.part} aria-labelledby={`${part.id}-title`}>
          <div className={styles.partHeading}>
            <p className={styles.eyebrow}>Part {index + 1}</p>
            <h3 id={`${part.id}-title`}>{part.title}</h3>
            <p>{part.summary}</p>
          </div>
          <ModuleTable part={part} />
        </section>)}
        <section className={styles.scaling} id="scaling-lab" aria-labelledby="scaling-title">
          <p className={styles.eyebrow}>Module 12 lab</p>
          <h2 id="scaling-title">The 100-Student Class</h2>
          <p>Use Codex to write a repeatable load test for the class catalog. Keep the dataset and request pattern fixed, and change one part of the Azure setup per run.</p>
          <div className={`${styles.tableFrame} ${styles.experimentFrame}`}>
            <table className={`${styles.moduleTable} ${styles.experimentTable}`} role="table" aria-labelledby="scaling-title">
              <thead role="rowgroup"><tr role="row">
                <th role="columnheader" scope="col">Experiment</th>
                <th role="columnheader" scope="col">Run in Azure</th>
                <th role="columnheader" scope="col">What to observe</th>
              </tr></thead>
              <tbody role="rowgroup">
                {scalingExperiments.map(([name, action, observation], index) => <tr role="row" key={name}>
                  <th role="rowheader" scope="row"><span className={styles.experimentName}><span>{String(index + 1).padStart(2, '0')}</span>{name}</span></th>
                  <td role="cell"><span className={styles.mobileLabel} aria-hidden="true">Run in Azure</span>{action}</td>
                  <td role="cell"><span className={styles.mobileLabel} aria-hidden="true">What to observe</span>{observation}</td>
                </tr>)}
              </tbody>
            </table>
          </div>
          <a className={styles.inlineLink} href="#module-12">Back to Module 12 <span aria-hidden="true">↑</span></a>
        </section>
        <section className={styles.azureSection} id="azure" aria-labelledby="azure-title">
          <h2 id="azure-title">Azure services used in the course</h2>
          <p>Start locally and add each service as your project needs it. More involved setups, such as Kubernetes and network protection, can be demonstrated in a shared instructor environment.</p>
          <div className={styles.serviceDirectory}>
            {azureGroups.map(group => <section className={styles.serviceGroup} key={group.title}>
              <h3>{group.title}</h3>
              <dl>{Object.entries(group.services).map(([id, [name, description]]) => <div key={id} id={`azure-${id}`}>
                <dt>{name}</dt><dd>{description}</dd>
              </div>)}</dl>
            </section>)}
          </div>
          <div className={styles.companions}><h3>Tools used alongside Azure</h3><p>Codex CLI, OpenAI API, LangChain, GitHub Actions, Docker, Helm, and Terraform.</p></div>
        </section>
        <footer className={styles.footer}>
          <Link href="/">Beyond Marks Online</Link>
          <a href="#syllabus">Back to syllabus <span aria-hidden="true">↑</span></a>
        </footer>
      </div>
    </main>
  </div>;
}
