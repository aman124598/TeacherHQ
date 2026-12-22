import { useState } from 'react'
import './App.css'

const app = 'https://teacherhq.vercel.app'
const tour = [
  { name: 'Attendance', title: 'Morning check-in', lines: [['08:34', 'Location verified'], ['08:35', 'Attendance recorded'], ['This week', '4 days present']] },
  { name: 'Schedule', title: 'Tuesday classes', lines: [['08:30', 'Mathematics · Room 12'], ['09:30', 'Physics · Lab 2'], ['10:30', 'Break'], ['10:50', 'Algebra · Room 12']] },
  { name: 'Leave', title: 'Leave requests', lines: [['Mar 12', 'Casual leave · Pending'], ['Feb 08', 'Medical leave · Approved']] }
]

function App() {
  const [page, setPage] = useState(0)
  const preview = tour[page]
  const plans = [
    {
      name: 'Starter',
      price: '₹499',
      period: '/month',
      target: 'Small institutes',
      points: ['Up to 50 staff', 'Attendance + Leave tracking', 'Email support'],
      tone: 'muted',
      link: 'https://checkout.dodopayments.com/buy/pdt_0Nbssx6RBsjWdjN6pCt20?quantity=1',
    },
    {
      name: 'Growth',
      price: '₹1,999',
      period: '/month',
      target: 'Growing campuses',
      points: ['Up to 500 staff', 'Advanced analytics', 'Priority support'],
      tone: 'highlight',
      link: 'https://checkout.dodopayments.com/buy/pdt_0Nbst8gsTLhHEJS9Q4LiT?quantity=1',
    },
    {
      name: 'Enterprise',
      price: 'Custom',
      period: '',
      target: 'Multi-campus systems',
      points: ['Unlimited staff', 'SSO + custom workflows', 'Dedicated success manager'],
      tone: 'muted',
      link: 'mailto:amanraj89969@gmail.com',
    },
  ]

  return (
    <div className="site">
      <header>
        <a className="logo" href="#home">TeacherHQ</a>
        <nav><a href="#features">Tour</a><a href="#pricing">Pricing</a><a href="#faq">FAQ</a></nav>
        <a className="button" href={app}>Sign in →</a>
      </header>
      <main id="home">
        <section className="hero">
          <div>
            <small>Teacher workspace</small>
            <h1>From check-in to the last class.</h1>
            <p>Mark attendance on campus, see your timetable and request leave in one place.</p>
            <div className="actions">
              <a className="button" href={app + '/signup'}>Create account →</a>
              <a href="mailto:amanraj89969@gmail.com?subject=TeacherHQ%20Demo%20Request">Book a demo</a>
            </div>
          </div>
          <img src="/campus.svg" alt="" />
        </section>
        <section id="features" className="tour">
          <div>
            <small>Product tour</small>
            <h2>A day at school</h2>
            <p>Choose a tool to explore a sample teacher workspace.</p>
            <div className="actions">{tour.map((item, index) =>
              <button key={item.name} aria-pressed={index === page} onClick={() => setPage(index)}>{item.name}</button>)}</div>
          </div>
          <article aria-live="polite">
            <small>Sample data</small>
            <h3>{preview.title}</h3>
            {preview.lines.map(([label, detail]) => <div className="row" key={label}><b>{label}</b><span>{detail}</span></div>)}
          </article>
        </section>
        <section id="pricing">
          <small>Plans</small>
          <h2>Choose a plan for your campus</h2>
          <div className="prices">
            {plans.map(plan => <article className={plan.tone} key={plan.name}>
              <h3>{plan.name}</h3><p>{plan.target}</p>
              <strong>{plan.price}</strong>{plan.period}
              <ul>{plan.points.map(point => <li key={point}>{point}</li>)}</ul>
              <a className="button" href={plan.link}>{plan.period ? 'Choose ' + plan.name : 'Contact us'} →</a>
            </article>)}
          </div>
        </section>
        <section id="faq">
          <small>FAQ</small><h2>Before you start</h2>
          <details><summary>How do teachers join?</summary><p>Create an account, then enter the invitation code shared by your organization.</p></details>
          <details><summary>Can campuses use different locations?</summary><p>Admins can set coordinates and an attendance radius for each branch.</p></details>
          <details><summary>Can I export attendance?</summary><p>Teachers can download monthly figures as CSV or PDF. Admins can export filtered attendance records as CSV.</p></details>
        </section>
      </main>
      <footer>© {new Date().getFullYear()} TeacherHQ <a href="#home">Back to top ↑</a></footer>
    </div>
  )
}

export default App
