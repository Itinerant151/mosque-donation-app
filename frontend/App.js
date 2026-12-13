import { useState } from 'react';
import CampaignsScreen from './CampaignsScreen';
import LoginScreen from './LoginScreen';
import MosqueRegisterScreen from './MosqueRegisterScreen';
import SignUpScreen from './SignUpScreen';
import StartScreen from './StartScreen';
import WelcomeScreen from './WelcomeScreen';

export default function App() {
  const [page, setPage] = useState('welcome');
  const [session, setSession] = useState(null);
  const goStart = () => setPage('start');

  if (page === 'campaigns') return <CampaignsScreen />;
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