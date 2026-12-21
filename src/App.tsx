import { Navigate, Route, Routes } from 'react-router'
import { Activity } from './screens/Activity'
import { Balances } from './screens/Balances'
import { GroupLayout } from './screens/GroupLayout'
import { Home } from './screens/Home'
import { Menus } from './screens/Menus'
import { Purchases } from './screens/Purchases'
import { Settings } from './screens/Settings'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/g/:token" element={<GroupLayout />}>
        <Route index element={<Balances />} />
        <Route path="menus" element={<Menus />} />
        <Route path="compras" element={<Purchases />} />
        <Route path="ajustes" element={<Settings />} />
        <Route path="actividad" element={<Activity />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
