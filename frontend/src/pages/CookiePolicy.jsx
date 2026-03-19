import PolicyLayout, { Section, P, Ul, InfoBox, ContactBlock } from './PolicyLayout';

const CookiePolicy = () => (
  <PolicyLayout
    title="Cookie Policy"
    subtitle="What cookies PathWeaver uses and why."
    lastUpdated="March 2026"
  >
    <InfoBox>
      PathWeaver uses only essential cookies and browser storage required for the application
      to function. We do not use advertising cookies, tracking cookies, or third-party analytics.
    </InfoBox>

    <Section title="1. What are cookies?">
      <P>
        Cookies are small text files stored in your browser by a website. They are used to
        remember information between page loads and sessions. PathWeaver also uses
        browser local storage, which works similarly but is not transmitted to the server
        with every request.
      </P>
    </Section>

    <Section title="2. What we store and why">
      <P>PathWeaver uses the following browser storage:</P>

      <div className="mt-4 overflow-hidden rounded-xl border border-slate-800">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-800 bg-slate-900">
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-400">Name</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-400">Type</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-400">Purpose</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-400">Duration</th>
            </tr>
          </thead>
          <tbody>
            {[
              { name: 'access_token', type: 'Local Storage', purpose: 'JWT access token for authenticating API requests', duration: '1 day' },
              { name: 'refresh_token', type: 'Local Storage', purpose: 'JWT refresh token used to obtain a new access token', duration: '7 days' },
              { name: 'user_data', type: 'Local Storage', purpose: 'Cached user profile to avoid redundant API calls on page load', duration: 'Session' },
              { name: 'theme', type: 'Local Storage', purpose: 'Stores your light/dark mode preference', duration: 'Persistent' },
            ].map((row, i) => (
              <tr key={row.name} className={`border-b border-slate-800/60 ${i % 2 === 0 ? 'bg-slate-950' : 'bg-slate-900/30'}`}>
                <td className="px-4 py-3 font-mono text-xs text-indigo-300">{row.name}</td>
                <td className="px-4 py-3 text-slate-400">{row.type}</td>
                <td className="px-4 py-3 text-slate-400">{row.purpose}</td>
                <td className="px-4 py-3 text-slate-500">{row.duration}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>

    <Section title="3. Essential storage only">
      <P>All storage listed above is strictly necessary for PathWeaver to function:</P>
      <Ul items={[
        'Without the access token, you cannot make authenticated API requests',
        'Without the refresh token, you would be logged out every time your access token expires',
        'The cached user data is used only to pre-populate the UI — it is refreshed from the server on every session',
        'The theme preference is purely a UI convenience with no impact on your data',
      ]} />
      <P>
        None of this storage is used for advertising, cross-site tracking, or analytics.
        We do not share any of this data with third parties.
      </P>
    </Section>

    <Section title="4. What we do NOT use">
      <Ul items={[
        'Google Analytics or any web analytics platform',
        'Facebook Pixel, TikTok Pixel, or any advertising pixel',
        'Hotjar, FullStory, or any session recording tool',
        'Third-party advertising cookies of any kind',
        'Cross-site tracking cookies',
        'Fingerprinting or device identification techniques',
      ]} />
    </Section>

    <Section title="5. Third-party services">
      <P>
        PathWeaver loads avatar images from <span className="font-mono text-xs text-slate-300">randomuser.me</span> on the
        landing page for illustration purposes. This is a public API and no personal data is
        sent. The images are not linked to your account.
      </P>
      <P>
        When you use PathWeaver's AI features, your resume data is sent to Google's Gemini API
        using your own API key. Google may store request logs according to their own privacy
        policy. PathWeaver has no control over Google's data practices.
      </P>
    </Section>

    <Section title="6. Managing your storage">
      <P>You can clear all PathWeaver storage at any time by:</P>
      <Ul items={[
        'Logging out — this clears your authentication tokens',
        'Opening browser DevTools → Application → Local Storage → clearing PathWeaver entries',
        'Using your browser\'s "Clear site data" option for localhost or the PathWeaver domain',
        'Deleting your account, which removes all server-side data associated with you',
      ]} />
      <P>
        Clearing storage will log you out. Your server-side account and data remain intact
        unless you explicitly delete your account.
      </P>
    </Section>

    <Section title="7. Consent">
      <P>
        Because PathWeaver uses only essential storage (no tracking or advertising), we do
        not require explicit cookie consent under most privacy regulations. However, by using
        PathWeaver, you acknowledge and accept this Cookie Policy.
      </P>
    </Section>

    <Section title="8. Changes to this policy">
      <P>
        If we introduce any new storage that is not strictly essential, we will update this
        policy, add a consent mechanism, and notify users. The "Last updated" date at the top
        of this page will reflect any changes.
      </P>
    </Section>

    <ContactBlock />
  </PolicyLayout>
);

export default CookiePolicy;