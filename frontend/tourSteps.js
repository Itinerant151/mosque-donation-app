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
        + 'donate, and where you can message the mosque behind a campaign.'];
    case 'myCampaigns':
      return ['Campaigns',
        'See how each of your campaigns is doing, record donations received in person, and '
        + 'close a campaign early.'];
    case 'zakat':
      return ['Zakat', 'Enter your savings and the price of gold to see the Zakat you may owe.'];
    case 'messages':
      return ['Messages', isMosque
        ? 'Read and reply to donors. Ticks under your messages show whether each one was sent, '
          + 'delivered or read. A red number on this button means messages are waiting.'
        : 'Write to a mosque and read its replies. Ticks under your messages show whether each '
          + 'one was sent, delivered or read. A red number on this button means messages are '
          + 'waiting.'];
    case 'profile':
      return ['Profile', isMosque
        ? 'See your account and your mosque\'s details, and change your name or email.'
        : 'See your details and a summary of your giving, and change your name or email.'];
    case 'settings':
      return ['Settings',
        'Switch between dark and light mode, change your password, read About, or replay this '
        + 'tour. Your choices are saved to your account.'];
    default:
      return [key, ''];
  }
}

export function buildTourSteps({ user, spots, tabs, tabRef, backRef, panelRef }) {
  const isMosque = user?.role === 'MOSQUE_ADMIN';
  // inset: 14 skips the gap GoldButton keeps above itself
  const button = (ref, title, text) => ({ ref, title, text, inset: 14 });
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
      button(spots.newCampaign, 'New campaign',
        'Post a project for your mosque so donors can support it.'),
      button(spots.payouts, 'Withdrawals',
        'See the money donated online to your mosque and withdraw it to your bank account.'),
    );
  } else {
    steps.push(
      button(spots.zakat, 'Zakat calculator',
        'Enter your savings and the price of gold to see the Zakat you may owe.'),
      button(spots.myDonations, 'My donations',
        'See everything you have given, and open a receipt for any donation.'),
    );
  }

  // 2. The bottom bar, then each of its buttons
  steps.push({
    ref: panelRef,
    title: 'The bottom bar',
    text: 'These buttons take you around the app from any page. The gold one shows where you are.',
  });
  tabs.forEach((tab) => {
    const [title, text] = tabText(tab.key, user);
    steps.push({ ref: tabRef(tab.key), title, text });
  });

  // 3. The Back button
  steps.push({
    ref: backRef,
    title: 'The Back button',
    text: 'The round arrow at the top left of every page takes you one step back, so you never '
      + 'have to scroll to the bottom to find Back. The Back button on your phone does the same.',
  });
  return steps;
}