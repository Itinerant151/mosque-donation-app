export function checkEmail(email = '') {
  return /^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/.test(email.trim()) ? '' : 'Enter a valid email address.';
}

export function checkPassword(password = '') {
  const ok = password.length >= 8 && password.length <= 72
    && /[A-Za-z]/.test(password) && /\d/.test(password) && /[^A-Za-z0-9\s]/.test(password);
  return ok ? '' : 'Password needs 8 or more characters, with a letter, a number and a symbol such as @ or !';
}

export function checkPhone(phone = '') {
  return /^\+?\d{7,15}$/.test(phone.replace(/[\s-]/g, '')) ? '' : 'Enter valid phone numbers.';
}