import { ImageBackground, StyleSheet, Text, View } from 'react-native';
import GoldButton from './GoldButton';
import { colors } from './theme';

// Wraps a button so the tour can find where it is on the screen
function Spot({ spotRef, children }) {
  return (
    <View ref={spotRef} collapsable={false} style={styles.spot}>
      {children}
    </View>
  );
}

// The bottom bar (Home, Campaigns, Messages, Profile, Settings) and the tour are drawn by
// App.js. This screen only keeps the buttons that the bottom bar does not have, and hands
// their refs to the tour through spotRefs.
export default function StartScreen({
  user, spotRefs, onZakat, onNewCampaign, onPayouts, onMyDonations, onMembers, onCommittee, onReport,
  onEvents, onReminders,
  onSignUp, onLogin, onLogout, onRegisterMosque,
}) {
  const isMosque = user?.role === 'MOSQUE_ADMIN';

  return (
    <ImageBackground source={require('./assets/background.png')} style={styles.fill} resizeMode="cover">
      <View style={[styles.content, { backgroundColor: colors.startShade }]}>
        <Text style={[styles.heading, { color: colors.gold }]}>
          {user ? `Welcome, ${user.mosqueName || user.name}` : 'How would you like to continue?'}
        </Text>

        {user ? (
          <>
            {isMosque ? (
              <>
                <Spot spotRef={spotRefs.newCampaign}>
                  <GoldButton label="New campaign" onPress={onNewCampaign} />
                </Spot>
                <Spot spotRef={spotRefs.payouts}>
                  <GoldButton label="Bank account" onPress={onPayouts} />
                </Spot>
                <Spot spotRef={spotRefs.report}>
                  <GoldButton label="Monthly report" onPress={onReport} />
                </Spot>
                <Spot spotRef={spotRefs.events}>
                  <GoldButton label="Events" onPress={onEvents} />
                </Spot>
                <Spot spotRef={spotRefs.members}>
                  <GoldButton label="Members" onPress={onMembers} />
                </Spot>
                <Spot spotRef={spotRefs.committee}>
                  <GoldButton label="Committee" onPress={onCommittee} />
                </Spot>
              </>
            ) : (
              <>
                <Spot spotRef={spotRefs.zakat}>
                  <GoldButton label="Zakat calculator" onPress={onZakat} />
                </Spot>
                <Spot spotRef={spotRefs.myDonations}>
                  <GoldButton label="My donations" onPress={onMyDonations} />
                </Spot>
              </>
            )}
            {isMosque ? (
              <Spot spotRef={spotRefs.reminders}>
                <GoldButton label="Reminders" onPress={onReminders} />
              </Spot>
            ) : null}
            <GoldButton label="Log out" onPress={onLogout} />
          </>
        ) : (
          <>
            <Spot spotRef={spotRefs.login}>
              <GoldButton label="Log in" onPress={onLogin} />
            </Spot>
            <Spot spotRef={spotRefs.signUp}>
              <GoldButton label="Create donor account" onPress={onSignUp} />
            </Spot>
            <Spot spotRef={spotRefs.mosque}>
              <GoldButton label="Register a mosque" onPress={onRegisterMosque} />
            </Spot>
          </>
        )}
      </View>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flex: 1, justifyContent: 'center', padding: 24 },
  heading: { fontFamily: 'serif', fontSize: 24, textAlign: 'center', marginBottom: 16 },
  spot: { width: '100%', maxWidth: 300, alignSelf: 'center' },
});