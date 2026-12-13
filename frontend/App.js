import { useState } from 'react';
import CampaignsScreen from './CampaignsScreen';
import WelcomeScreen from './WelcomeScreen';

export default function App() {
  const [started, setStarted] = useState(false);

  return started
    ? <CampaignsScreen />
    : <WelcomeScreen onStart={() => setStarted(true)} />;
}