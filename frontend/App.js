import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import CampaignsScreen from './CampaignsScreen';
import LoginScreen from './LoginScreen';
import MosqueRegisterScreen from './MosqueRegisterScreen';
import NewCampaignScreen from './NewCampaignScreen';
import SignUpScreen from './SignUpScreen';
import StartScreen from './StartScreen';
import WelcomeScreen from './WelcomeScreen';
import ZakatScreen from './ZakatScreen';

export default function App() {
  const [page, setPage] = useState('welcome');
  const [session, setSession] = useState(null);
  const goStart = () => setPage('start');

  function renderPage() {
    if (page === 'campaigns') {
      return (
        <CampaignsScreen
          token={session?.token}
          onLogin={() => setPage('login')}
          onBack={goStart}
        />
      );
    }
    if (page === 'zakat') return <ZakatScreen onBack={goStart} />;
    if (page === 'newCampaign') return <NewCampaignScreen token={session?.token} onBack={goStart} />;
    if (page === 'signup') return <SignUpScreen onBack={goStart} />;
    if (page === 'mosque') return <MosqueRegisterScreen onBack={goStart} />;
    if (page === 'login') {
      return (
        <LoginScreen
          onBack={goStart}
          onLogin={(data) => {
            setSession(data);
            goStart();
          }}
        />
      );
    }
    if (page === 'start') {
      return (
        <StartScreen
          user={session?.user}
          onCampaigns={() => setPage('campaigns')}
          onZakat={() => setPage('zakat')}
          onNewCampaign={() => setPage('newCampaign')}
          onSignUp={() => setPage('signup')}
          onLogin={() => setPage('login')}
          onLogout={() => setSession(null)}
          onRegisterMosque={() => setPage('mosque')}
          onBack={() => setPage('welcome')}
        />
      );
    }
    return <WelcomeScreen onStart={goStart} />;
  }

  return (
    <>
      <StatusBar style="light" />
      {renderPage()}
    </>
  );
}