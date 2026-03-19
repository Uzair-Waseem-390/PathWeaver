import PolicyLayout, { Section, P, Ul, InfoBox, ContactBlock } from './PolicyLayout';

const PrivacyPolicy = () => (
  <PolicyLayout
    title="Privacy Policy"
    subtitle="How PathWeaver collects, uses, and protects your personal information."
    lastUpdated="March 2026"
  >
    <InfoBox>
      PathWeaver is a personal project built and maintained by a solo developer. We take your
      privacy seriously and collect only what is strictly necessary to provide the service.
    </InfoBox>

    <Section title="1. Who we are">
      <P>
        PathWeaver is an AI-powered job discovery assistant built by Uzair Waseem. The service
        is provided free of charge and is currently in open beta. References to "we", "us", or
        "PathWeaver" throughout this policy refer to the developer and this application.
      </P>
    </Section>

    <Section title="2. Information we collect">
      <P>We collect the following information when you use PathWeaver:</P>
      <Ul items={[
        'Email address and password (hashed with bcrypt — your plain-text password is never stored)',
        'First and last name (optional)',
        'City and country (used to filter onsite job results)',
        'Job keywords you are interested in',
        'Your Gemini API key (encrypted with AES-256 before storage)',
        'Resume file (PDF or DOCX) you upload for analysis',
        'Structured data extracted from your resume (skills, experience, education)',
        'Phone number, LinkedIn, GitHub, and portfolio URLs (optional profile fields)',
        'Job analyses, match scores, and AI recommendations generated from your resume',
        'Email logs of notifications sent to you',
        'Scraper and analysis run timestamps',
      ]} />
    </Section>

    <Section title="3. How we use your information">
      <P>Your data is used solely to provide the PathWeaver service:</P>
      <Ul items={[
        'Authenticating you and managing your account session',
        'Filtering scraped job results by your keywords, city, and country',
        'Sending your resume data to the Gemini API (using your own API key) to generate match scores and recommendations',
        'Building tailored PDF resumes using AI recommendations',
        'Sending email notifications when high-match jobs are found',
        'Displaying your job match history on the dashboard',
      ]} />
      <P className="mt-3">
        We do not use your data for advertising, profiling, or any purpose beyond running the
        service you signed up for.
      </P>
    </Section>

    <Section title="4. Your Gemini API key">
      <P>
        PathWeaver requires a Google Gemini API key to run AI analysis. This key belongs to you
        and is linked to your own Google AI quota. We store it encrypted (AES-256) in the
        database and decrypt it in memory only when needed to call the API. We never log, share,
        or transmit your key to any party other than Google's Gemini endpoint.
      </P>
    </Section>

    <Section title="5. Resume data">
      <P>
        Your uploaded resume file is stored securely on the server. Extracted structured data
        (skills, experience, education) is stored in the database to enable job matching and
        resume building. Built PDF resumes are saved to a dedicated folder and are accessible
        only through authenticated API endpoints.
      </P>
    </Section>

    <Section title="6. Third-party services">
      <P>PathWeaver integrates with the following external services:</P>
      <Ul items={[
        'Google Gemini API — to perform AI job analysis (your own API key, your own quota)',
        'JoinRise API — to fetch job listings (public API, no personal data sent)',
        'WeWorkRemotely RSS — to fetch remote job listings (public feed, no personal data sent)',
        'Gmail SMTP — to send notification emails to your registered address',
        'Redis — as a task queue broker (runs locally or on your own server)',
      ]} />
    </Section>

    <Section title="7. Data retention">
      <P>
        Your account data is retained until you delete your account. Job analyses and scraped
        jobs older than 30 days may be pruned automatically to keep the database lean. Built PDF
        resumes are retained indefinitely unless you delete them. You may delete your account at
        any time from the Profile → Security → Danger Zone section, which permanently removes
        all your data.
      </P>
    </Section>

    <Section title="8. Data security">
      <Ul items={[
        'Passwords are hashed using bcrypt — never stored in plain text',
        'Gemini API keys are encrypted with AES-256 at rest',
        'All authenticated API endpoints require a valid JWT token',
        'Resume files are served only through authenticated download endpoints',
        'No payment data is collected or stored',
      ]} />
    </Section>

    <Section title="9. Your rights">
      <P>You have the right to:</P>
      <Ul items={[
        'Access all data associated with your account (available via the API)',
        'Update or correct your personal information at any time via the Profile page',
        'Delete your account and all associated data permanently',
        'Export your resume data (contact us and we will provide it)',
        'Withdraw your Gemini API key by clearing it from your profile',
      ]} />
    </Section>

    <Section title="10. Cookies">
      <P>
        PathWeaver uses essential cookies and local storage only for authentication token
        management (JWT). No tracking or advertising cookies are used. See our{' '}
        <a href="/cookies" className="text-indigo-400 hover:text-indigo-300">Cookie Policy</a> for details.
      </P>
    </Section>

    <Section title="11. Changes to this policy">
      <P>
        If this policy changes materially, we will update the "Last updated" date at the top of
        this page. Continued use of the service after changes constitutes acceptance of the
        updated policy.
      </P>
    </Section>

    <ContactBlock />
  </PolicyLayout>
);

export default PrivacyPolicy;