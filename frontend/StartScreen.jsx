import { useRef } from 'react';
import { ImageBackground, Pressable, StyleSheet, Text, View } from 'react-native';
import GoldButton from './GoldButton';
import SpotlightTour from './SpotlightTour';
import { colors } from './theme';

// Wraps a button so the tour can find where it is on the screen
function Spot({ spotRef, children }) {
  return (
    <View ref={spotRef} collapsable={false} style={styles.spot}>
      {children}
    </View>
  );
}

export default function StartScreen({
  user, tourOpen, onTourDone, onCampaigns, onZakat, onNewCampaign, onMyCampaigns,
  onPayouts, onMyDonations, onProfile, onSignUp, onLogin, onLogout, onRegisterMosque, onBack,
}) {
  const campaignsRef = useRef(null);
  const zakatRef = useRef(null);
  const newCampaignRef = useRef(null);
  const myCampaignsRef = useRef(null);
  const payoutsRef = useRef(null);
  const myDonationsRef = useRef(null);
  const profileRef = useRef(null);
  const loginRef = useRef(null);
  const signUpRef = useRef(null);
  const mosqueRef = useRef(null);

  const isMosque = user?.role === 'MOSQUE_ADMIN';

  // inset: 14 skips the gap GoldButton keeps above itself
  const button = (ref, title, text) => ({ ref, title, text, inset: 14 });

  const steps = [
    // Mosques only work with their own campaigns, and the Zakat calculator is for donors
    ...(isMosque
      ? []
      : [
        button(campaignsRef, 'View campaigns',
          'See projects from approved mosques and how much each has raised. This is where you donate.'),
        button(zakatRef, 'Zakat calculator',
          'Enter your savings and the price of gold to see the Zakat you may owe.'),
      ]),
    ...(user
      ? [
        ...(isMosque
          ? [
            button(newCampaignRef, 'New campaign',
              'Post a project for your mosque so donors can support it.'),
            button(myCampaignsRef, 'My campaigns',
              'See how each campaign is doing, record donations received in person, and close a campaign early.'),
            button(payoutsRef, 'Withdrawals',
              'See the money donated online to your mosque and withdraw it to your bank account.'),
          ]
          : [
            button(myDonationsRef, 'My donations', 'See everything you have given.'),
          ]),
        button(profileRef, 'My profile',
          'See your account details and a summary of your activity. You can also change your name here.'),
      ]
      : [
        button(loginRef, 'Log in', 'You need to be logged in to donate.'),
        button(signUpRef, 'Create donor account',
          'New here? Create an account to start giving.'),
        button(mosqueRef, 'Register a mosque',
          'Run a mosque? Register it here. Once approved, you can post campaigns.'),
      ]),
    {
      rect: (width) => ({ x: width - 56, y: 36, w: 40, h: 40 }),
      title: 'Settings',
      text: 'Switch between dark and light mode, change your password, read About, or replay this tour.',
    },
  ];

  return (
    <ImageBackground source={require('./assets/background.png')} style={styles.fill} resizeMode="cover">
      <View style={[styles.content, { backgroundColor: colors.startShade }]}>
        <Text style={[styles.heading, { color: colors.gold }]}>
          {user ? `Welcome, ${user.mosqueName || user.name}` : 'How would you like to continue?'}
        </Text>

        {isMosque ? null : (
          <>
            <Spot spotRef={campaignsRef}>
              <GoldButton label="View campaigns" onPress={onCampaigns} />
            </Spot>
            <Spot spotRef={zakatRef}>
              <GoldButton label="Zakat calculator" onPress={onZakat} />
            </Spot>
          </>
        )}

        {user ? (
          <>
            {isMosque ? (
              <>
                <Spot spotRef={newCampaignRef}>
                  <GoldButton label="New campaign" onPress={onNewCampaign} />
                </Spot>
                <Spot spotRef={myCampaignsRef}>
                  <GoldButton label="My campaigns" onPress={onMyCampaigns} />
                </Spot>
                <Spot spotRef={payoutsRef}>
                  <GoldButton label="Withdrawals" onPress={onPayouts} />
                </Spot>
              </>
            ) : (
              <Spot spotRef={myDonationsRef}>
                <GoldButton label="My donations" onPress={onMyDonations} />
              </Spot>
            )}
            <Spot spotRef={profileRef}>
              <GoldButton label="My profile" onPress={onProfile} />
            </Spot>
            <GoldButton label="Log out" onPress={onLogout} />
          </>
        ) : (
          <>
            <Spot spotRef={loginRef}>
              <GoldButton label="Log in" onPress={onLogin} />
            </Spot>
            <Spot spotRef={signUpRef}>
              <GoldButton label="Create donor account" onPress={onSignUp} />
            </Spot>
            <Spot spotRef={mosqueRef}>
              <GoldButton label="Register a mosque" onPress={onRegisterMosque} />
            </Spot>
          </>
        )}

        <Pressable onPress={onBack}>
          <Text style={[styles.back, { color: colors.cream }]}>Back</Text>
        </Pressable>
      </View>

      {tourOpen ? <SpotlightTour steps={steps} onDone={onTourDone} /> : null}
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flex: 1, justifyContent: 'center', padding: 24 },
  heading: { fontFamily: 'serif', fontSize: 24, textAlign: 'center', marginBottom: 16 },
  back: { textAlign: 'center', marginTop: 24 },
  spot: { width: '100%', maxWidth: 300, alignSelf: 'center' },
});