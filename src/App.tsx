import { BrowserRouter, HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import Crews from './pages/Crews'
import Dashboard from './pages/Dashboard'
import PeopleView from './pages/PeopleView'
import ProjectBoard from './pages/ProjectBoard'
import Projects from './pages/Projects'
import { StoreProvider } from './store/store'

// Static previews (no server rewrites) use hash URLs: build with VITE_HASH_ROUTER=1
const Router = import.meta.env.VITE_HASH_ROUTER ? HashRouter : BrowserRouter

export default function App() {
  return (
    <StoreProvider>
      <Router>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<ProjectBoard />} />
            <Route path="people" element={<PeopleView />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="projects" element={<Projects />} />
            <Route path="crews" element={<Crews />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </Router>
    </StoreProvider>
  )
}
