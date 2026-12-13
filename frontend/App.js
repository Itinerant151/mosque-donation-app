import { useState } from 'react';
import CampaignsScreen from './CampaignsScreen';
import SignUpScreen from './SignUpScreen';
import WelcomeScreen from './WelcomeScreen';

export default function App() {
  const [page, setPage] = useState('welcome');

  if (page === 'campaigns') return <CampaignsScreen />;
  if (page === 'signup') return <SignUpScreen onBack={() => setPage('welcome')} />;

  return (
    <WelcomeScreen
      onStart={() => setPage('campaigns')}
      onSignUp={() => setPage('signup')}
    />
  );
}
