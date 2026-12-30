import { Navigate, Route, Routes } from 'react-router'
import { Activity } from './screens/Activity'
import { Balances } from './screens/Balances'
import { CreateGroup } from './screens/CreateGroup'
import { GroupLayout } from './screens/GroupLayout'
import { Start } from './screens/Home'
import { Install } from './screens/Install'
import { Invite } from './screens/Invite'
import { Menus } from './screens/Menus'
import { Purchases } from './screens/Purchases'
import { Settings } from './screens/Settings'
import { Summary } from './screens/Summary'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Start />} />
      {/* Nada en la app lleva acá (spec 007, D4): quien ya tiene un grupo no ve cómo crear otro. */}
      <Route path="/crear" element={<CreateGroup />} />
      <Route path="/g/:token" element={<GroupLayout />}>
        <Route index element={<Balances />} />
        <Route path="menus" element={<Menus />} />
        <Route path="compras" element={<Purchases />} />
        <Route path="ajustes" element={<Settings />} />
        <Route path="actividad" element={<Activity />} />
        <Route path="resumen" element={<Summary />} />
        <Route path="invitar" element={<Invite />} />
        {/* La dirección que guarda el ícono del iPhone (spec 008). */}
        <Route path="instalar" element={<Install />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
