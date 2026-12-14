import { Layout } from "@/components/Layout";
import { navigate, useRoute } from "@/router";
import { HomePage } from "@/pages/HomePage";
import { PlayersPage } from "@/pages/PlayersPage";
import { PlayerProfilePage } from "@/pages/PlayerProfilePage";
import { MatchesPage } from "@/pages/MatchesPage";
import { RecordPage } from "@/pages/RecordPage";
import { TeamsPage } from "@/pages/TeamsPage";
import { MatchWizardPage } from "@/pages/MatchWizardPage";
import { MatchesListPage } from "@/pages/MatchesListPage";
import { LiveScorerPage } from "@/pages/LiveScorerPage";
import { MatchCentrePage } from "@/pages/MatchCentrePage";
import { TournamentsPage } from "@/pages/TournamentsPage";
import { AuthPage } from "@/pages/AuthPage";
import { TeamWorkspacePage } from "@/pages/TeamWorkspacePage";
import { JoinTeamPage } from "@/pages/JoinTeamPage";
import { OverlayPage, PublicPlayerPage, PublicScorecardPage, PublicTournamentPage } from "@/pages/PublicPages";
import { ReportPage } from "@/pages/ReportPage";
import { AnalyticsPage } from "@/pages/AnalyticsPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { ComparePlayersPage } from "@/pages/ComparePlayersPage";
import { EcosystemPage } from "@/pages/EcosystemPage";
import { CommunityPage } from "@/pages/CommunityPage";
import { ProfilePage } from "@/pages/ProfilePage";
import { MorePage } from "@/pages/MorePage";
import { TossPage } from "@/pages/TossPage";
import { AwardsPage } from "@/pages/AwardsPage";
import { CertificatePage } from "@/pages/CertificatePage";
import { useEffect, useState } from "react";
import { userStore } from "@/data/store";

export default function App() {
  const raw = useRoute();
  const [pathname, query = ""] = raw.split("?");
  const params = new URLSearchParams(query);
  const [user, setUser] = useState(userStore.get());

  useEffect(() => {
    const unsubscribe = userStore.subscribe(() => setUser(userStore.get()));
    return () => { unsubscribe(); };
  }, []);

  // Public scorecards, player cards and overlays are readable without an account.
  const publicRoute = pathname.startsWith("/p/match/") || pathname.startsWith("/p/player/") || pathname.startsWith("/p/tournament/") || pathname.startsWith("/overlay/");
  // Casual scorers can start and score a match without an account. Data is saved
  // under the local guest dataset and merged into their profile when they sign in.
  const guestScoringRoute = pathname === "/create-match" || pathname === "/fixtures" || /^\/matches\/[^/]+\/score$/.test(pathname);
  if (!user && !publicRoute && !guestScoringRoute) {
    return (
      <div className="auth-shell">
        <div className="auth-brand"><span className="brand-mark">R</span><span className="brand-name italic">RUNOVA</span><span className="brand-tag">Every ball. Counted right.</span></div>
        <AuthPage />
      </div>
    );
  }

  let page: React.ReactNode;
  if (pathname === "/") page = <HomePage />;
  else if (pathname === "/more") page = <MorePage />;
  else if (pathname === "/toss") page = <TossPage />;
  else if (pathname === "/awards") page = <AwardsPage />;
  else if (/^\/certificate\/[^/]+\/[^/]+$/.test(pathname)) page = <CertificatePage matchId={pathname.split("/")[2]} awardKey={pathname.split("/")[3]} />;
  else if (pathname === "/profile") page = <ProfilePage />;
  else if (pathname === "/profile/edit") page = <ProfilePage section="edit" />;
  else if (pathname === "/profile/settings") page = <ProfilePage section="settings" />;
  else if (pathname.startsWith("/profile/")) page = <ProfilePage rnvId={pathname.slice("/profile/".length)} />;
  else if (pathname === "/players") page = <PlayersPage />;
  else if (pathname.startsWith("/players/")) page = <PlayerProfilePage playerId={pathname.slice("/players/".length)} />;
  else if (pathname === "/record") page = <RecordPage preselectPlayerId={params.get("player") ?? undefined} />;
  else if (pathname === "/matches") page = <MatchesPage />;
  else if (pathname === "/teams") page = <TeamsPage />;
  else if (pathname.startsWith("/teams/")) page = <TeamWorkspacePage teamId={pathname.slice("/teams/".length)} />;
  else if (pathname.startsWith("/join/")) page = <JoinTeamPage token={pathname.slice("/join/".length)} />;
  else if (pathname.startsWith("/p/match/")) page = <PublicScorecardPage matchId={pathname.slice("/p/match/".length)} />;
  else if (pathname.startsWith("/p/player/")) page = <PublicPlayerPage playerId={pathname.slice("/p/player/".length)} />;
  else if (pathname.startsWith("/p/tournament/")) page = <PublicTournamentPage tournamentId={pathname.slice("/p/tournament/".length)} />;
  else if (pathname.startsWith("/overlay/")) page = <OverlayPage matchId={pathname.slice("/overlay/".length)} />;
  else if (pathname.startsWith("/report/")) page = <ReportPage matchId={pathname.slice("/report/".length)} />;
  else if (pathname === "/create-match") page = <MatchWizardPage />;
  else if (pathname === "/fixtures") page = <MatchesListPage />;
  else if (pathname === "/tournaments") page = <TournamentsPage />;
  else if (pathname === "/analytics") page = <AnalyticsPage />;
  else if (pathname === "/compare") page = <ComparePlayersPage />;
  else if (pathname === "/ecosystem") page = <EcosystemPage />;
  else if (pathname === "/community") page = <CommunityPage />;
  else if (pathname === "/settings") page = <SettingsPage />;
  else if (pathname === "/auth") page = <AuthPage />;
  else if (/^\/matches\/[^/]+\/score$/.test(pathname)) page = <LiveScorerPage matchId={pathname.split("/")[2]} />;
  else if (/^\/matches\/[^/]+$/.test(pathname)) page = <MatchCentrePage matchId={pathname.split("/")[2]} />;
  else page = (
    <div className="card card-pad empty"><h3>Page not found</h3><button className="btn btn-primary" onClick={() => navigate("/")}>Go home</button></div>
  );

  return <Layout path={pathname}>{page}</Layout>;
}
