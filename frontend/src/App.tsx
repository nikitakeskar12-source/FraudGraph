import { Navigate, Route, Routes } from 'react-router-dom'
import Workspace from './pages/Workspace'

export default function App() {
  return (
    <div className="min-h-screen">
      <Routes>
        <Route path="/" element={<Workspace />} />
        <Route path="/transactions" element={<Workspace />} />
        <Route path="/datasets" element={<Workspace />} />
        <Route path="/app/*" element={<Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  )
}
