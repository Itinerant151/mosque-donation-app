// The steps of the "How to use SadaqahHub" tour. App.js draws the tour over the whole screen,
// so it can point at the bottom bar and the Back button as well as the buttons of the page.

// What each button of the bottom bar says in the tour. Some depend on who is using the app.
function tabText(key, user) {
  const isMosque = user?.role === 'MOSQUE_ADMIN';
  switch (key) {
    case 'start':
      return ['Home', 'Takes you back to the home page from anywhere in the app.'];
    case 'campaigns':
      return ['Campaigns',
        'See projects from approved mosques and how much each has raised. This is where you '
        + 'donate, message the mosque, or open its page to see its events and join it.'];
    case 'myCampaigns':
      return ['Campaigns',
        'See how each of your campaigns is doing, record donations received in person, and '
        + 'close a campaign early.'];
    case 'zakat':
      return ['Zakat', isMosque
        ? 'See the Zakat requests sent to your mosque, and approve or decline them.'
        : 'Enter your savings and the price of gold to see the Zakat you may owe.'];
    case 'reminders':
      return ['Schedule',
        'Plan weekly or monthly donations, and set Jumu\'ah and Eid reminders. You pay only '
        + 'when you choose to.'];
    case 'messages':
      return ['Messages', `${isMosque ? 'Reply to donors.' : 'Chat with a mosque.'} Tap your own `
        + 'message to edit or delete it.'];
    case 'profile':
      return ['Profile', isMosque
        ? 'See your account and your mosque\'s details, and change your name or email.'
        : 'See your details and a summary of your giving, and change your name or email.'];
    case 'settings':
      return ['Settings',
        'Change the theme or your password, see your schedules, replay this tour or log out.'];
    default:
      return [key, ''];
  }
}

export function buildTourSteps({ user, spots, tabs, tabRef, backRef, panelRef }) {
  const isMosque = user?.role === 'MOSQUE_ADMIN';
  // inset: 14 skips the gap GoldButton keeps above itself
  const button = (ref, title, text) => ({ ref, title, text, inset: 14 });
  const tile = (ref, title, text) => ({ ref, title, text });
  const steps = [];

  // 1. The buttons on the home page
  if (!user) {
    steps.push(
      button(spots.login, 'Log in', 'You need to be logged in to donate.'),
      button(spots.signUp, 'Create donor account', 'New here? Create an account to start giving.'),
      button(spots.mosque, 'Register a mosque',
        'Run a mosque? Register it here. Once approved, you can post campaigns.'),
    );
  } else if (isMosque) {
    steps.push(
      tile(spots.newCampaign, 'New campaign',
        'Post a project for your mosque so donors can support it.'),
      tile(spots.payouts, 'Bank account',
        'Add the account for online donations. Once SadaqahHub confirms it, Paystack pays gifts '
        + 'straight into it.'),
      tile(spots.report, 'Monthly report',
        'See what your mosque received each month, and share it as a PDF or text.'),
      tile(spots.events, 'Events',
        'Add Jumu\'ah, lectures, classes and Eid prayers, and edit or cancel them.'),
      tile(spots.members, 'Members', 'See the people who have joined your mosque.'),
      tile(spots.committee, 'Committee', 'Manage your mosque\'s committee login.'),
      tile(spots.reminders, 'Reminders', 'Set your Jumu\'ah and Eid reminders.'),
    );
  } else {
    steps.push(
      tile(spots.zakat, 'Zakat calculator',
        'Work out the Zakat you may owe, then ask a mosque to receive it.'),
      tile(spots.myDonations, 'My donations',
        'See everything you have given, and open a receipt for any donation.'),
    );
  }

  // 2. The bottom bar, then each of its buttons
  steps.push({
    ref: panelRef,
    title: 'The bottom bar',
    text: 'These buttons take you around the app from any page. Highlighted, so you know where you are.',
  });
  tabs.forEach((tab) => {
    const [title, text] = tabText(tab.key, user);
    steps.push({ ref: tabRef(tab.key), title, text });
  });

  // 3. The Back button
  steps.push({
    ref: backRef,
    title: 'The Back button',
    text: 'The round arrow at the top left of every page takes you one step back.',
  });
  return steps;
}