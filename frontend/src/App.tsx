import { lazy, Suspense, type ReactNode } from 'react'
import { Analytics, type BeforeSendEvent } from '@vercel/analytics/react'
import { Route, Routes } from 'react-router'
import { AppLayout, PageSpinner } from './components/AppLayout'
import Home from './pages/Home'

// Lazy-load everything past the home page (NFR-2: small first load on 3G).
const Builder = lazy(() => import('./pages/Builder'))
const Analysis = lazy(() => import('./pages/Analysis'))
const Wizard = lazy(() => import('./pages/Wizard'))
const Results = lazy(() => import('./pages/Results'))
const Glossary = lazy(() => import('./pages/Glossary'))
const SavedTicket = lazy(() => import('./pages/SavedTicket'))
const MyTickets = lazy(() => import('./pages/MyTickets'))
const Community = lazy(() => import('./pages/Community'))
const Contact = lazy(() => import('./pages/Contact'))
const NotFound = lazy(() => import('./pages/NotFound'))
// The admin area (B6) is its own app shell and its own chunks: public visitors never download it.
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'))
const AdminLogin = lazy(() => import('./pages/admin/Login'))
const AdminSetup = lazy(() => import('./pages/admin/Setup'))
const AdminAccounts = lazy(() => import('./pages/admin/Admins'))
const AdminCalibration = lazy(() => import('./pages/admin/Calibration'))
const AdminDashboard = lazy(() => import('./pages/admin/Dashboard'))
const AdminResults = lazy(() => import('./pages/admin/ResultEntry'))
const AdminThresholds = lazy(() => import('./pages/admin/Thresholds'))
const AdminFeatureFlags = lazy(() => import('./pages/admin/FeatureFlags'))
const AdminContacts = lazy(() => import('./pages/admin/Contacts'))
const Styleguide = import.meta.env.DEV ? lazy(() => import('./pages/Styleguide')) : null

export default function App() {
  return (
    <>
      {/* Page views, cookieless. Only records on Vercel; in dev it just logs to the console. */}
      <Analytics beforeSend={hidePrivateIds} />
      <Routes>
        <Route path="admin/login" element={<Lazy><AdminLogin /></Lazy>} />
        <Route path="admin/setup" element={<Lazy><AdminSetup /></Lazy>} />
        <Route path="admin" element={<Lazy><AdminLayout /></Lazy>}>
          <Route index element={<AdminDashboard />} />
          <Route path="results" element={<AdminResults />} />
          <Route path="thresholds" element={<AdminThresholds />} />
          <Route path="features" element={<AdminFeatureFlags />} />
          <Route path="admins" element={<AdminAccounts />} />
          <Route path="calibration" element={<AdminCalibration />} />
          <Route path="contacts" element={<AdminContacts />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route element={<AppLayout />}>
          <Route index element={<Home />} />
          <Route path="ticket" element={<Builder />} />
          <Route path="ticket/analysis" element={<Analysis />} />
          <Route path="wizard/*" element={<Wizard />} />
          <Route path="results" element={<Results />} />
          <Route path="glossary" element={<Glossary />} />
          <Route path="t/:id" element={<SavedTicket />} />
          <Route path="tickets" element={<MyTickets />} />
          <Route path="community" element={<Community />} />
          <Route path="contact" element={<Contact />} />
          {Styleguide && <Route path="dev/styleguide" element={<Styleguide />} />}
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </>
  )
}

/** Saved-ticket links are private (anyone with one can view it), so analytics sees /t/[id], never the id. */
function hidePrivateIds(event: BeforeSendEvent): BeforeSendEvent {
  return { ...event, url: event.url.replace(/\/t\/[^/?#]+/, '/t/[id]') }
}

/** Pages outside the public layout need their own loading fallback. */
function Lazy({ children }: { children: ReactNode }) {
  return <Suspense fallback={<PageSpinner />}>{children}</Suspense>
}
