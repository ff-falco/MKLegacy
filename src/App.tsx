import { BrowserRouter, Route, Routes } from "react-router-dom";
import LandingPage from "./pages/LandingPage";
import PreTournamentPage from "./pages/PreTournamentPage";
import RaceManagerPage from "./pages/RaceManagerPage";
import TierListPage from "./pages/TierListPage";
import TournamentPage from "./pages/TournamentPage";

// Flusso: / (crea o riprendi) → /tournament (iscrizioni) → /pretournament (regole) → /racemanager (gare)
export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/tierlist" element={<TierListPage />} />
        <Route path="/tournament/:code" element={<TournamentPage />} />
        <Route path="/pretournament/:code" element={<PreTournamentPage />} />
        <Route path="/racemanager/:code" element={<RaceManagerPage />} />
      </Routes>
    </BrowserRouter>
  );
}
