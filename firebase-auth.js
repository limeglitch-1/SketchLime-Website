const FIREBASE_VERSION = '13.4.0';
const firebaseConfig = window.SKETCHLIME_FIREBASE_CONFIG || {};
const $account = (selector) => document.querySelector(selector);
let firebaseClient;
let firebaseClientPromise;
let currentUser = null;
let authMode = 'signin';
let accountFormValidationAttempted = false;

function hasFirebaseConfig() {
  return ['apiKey', 'authDomain', 'projectId', 'appId'].every((key) =>
    typeof firebaseConfig[key] === 'string' && firebaseConfig[key].trim().length > 0
  );
}

function setAccountStatus(message, isError) {
  const status = $account('#account-auth-status');
  status.textContent = message;
  status.classList.toggle('is-error', Boolean(isError));
}

function setCloudStatus(message, isError) {
  const status = $account('#cloud-status');
  status.textContent = message;
  status.classList.toggle('is-error', Boolean(isError));
}

function localError(message) {
  const error = new Error(message);
  error.name = 'SketchLimeError';
  return error;
}

function getSetupMessage() {
  if (!hasFirebaseConfig()) return 'أضف إعداد Firebase Web في firebase-config.js قبل استخدام الحساب السحابي.';
  if (!['http:', 'https:'].includes(window.location.protocol)) return 'شغّل الموقع عبر HTTP أو HTTPS؛ فتحه مباشرةً كملف لا يسمح باتصال Firebase.';
  return 'تأكد من تفعيل Email/Password وGoogle، وإنشاء Firestore ونشر قواعد firestore.rules في Firebase.';
}

function updateAccountView() {
  const signedIn = Boolean(currentUser);
  $account('#account-dialog').classList.toggle('is-auth-mode', !signedIn);
  if (signedIn) $account('#account-dialog-title').textContent = 'حساب SketchLime';
  else renderAuthMode();
  $account('#account-signed-out').hidden = signedIn;
  $account('#account-signed-out').classList.toggle('is-hidden', signedIn);
  $account('#account-signed-in').hidden = !signedIn;
  $account('#account-signed-in').classList.toggle('is-hidden', !signedIn);
  $account('#account-user-email').textContent = currentUser ? currentUser.email || 'حساب Firebase' : '';
  document.querySelectorAll('.account-trigger').forEach((button) => {
    const avatar = button.querySelector('.account-trigger-avatar');
    const fallback = button.querySelector('.account-trigger-fallback');
    const label = button.querySelector('.account-trigger-label');
    const photoURL = currentUser && currentUser.photoURL;
    const accountName = currentUser && (currentUser.displayName || currentUser.email);

    button.classList.toggle('is-signed-in', signedIn);
    button.setAttribute('aria-label', signedIn ? `حساب ${accountName || ''}` : 'تسجيل الدخول');
    button.title = signedIn ? accountName || 'حسابي' : 'تسجيل الدخول';
    label.hidden = signedIn;
    label.textContent = signedIn ? '' : 'تسجيل الدخول';
    avatar.hidden = !photoURL;
    if (photoURL && avatar.getAttribute('src') !== photoURL) avatar.src = photoURL;
    if (!photoURL) avatar.removeAttribute('src');
    fallback.hidden = !signedIn || Boolean(photoURL);
    fallback.textContent = signedIn ? (accountName ? accountName.trim().charAt(0).toUpperCase() : 'ح') : '';
    avatar.onerror = () => {
      if (!currentUser || avatar.getAttribute('src') !== currentUser.photoURL) return;
      avatar.hidden = true;
      fallback.hidden = false;
    };
  });
  setAuthBusy(false);
}

function renderAuthMode() {
  const signingUp = authMode === 'signup';
  const resetting = authMode === 'reset';
  $account('#account-dialog-title').textContent = resetting
    ? 'أهلاً بك في إعداد كلمة المرور'
    : signingUp ? 'أنشئ حسابك في SketchLime' : 'مرحباً بك في SketchLime';
  $account('#account-auth-description').textContent = resetting
    ? 'أدخل بريدك الإلكتروني لإرسال رابط تعيين كلمة مرور جديدة.'
    : signingUp ? 'أنشئ حساب SketchLime الخاص بك واحتفظ بمشاريعك.'
      : 'سجّل الدخول إلى حساب SketchLime الخاص بك الآن.';
  $account('#account-submit').textContent = resetting ? 'تأكيد' : signingUp ? 'إنشاء حساب' : 'التالي';
  $account('#account-password-group').hidden = resetting;
  $account('#account-password').required = !resetting;
  $account('#account-mode-copy').textContent = resetting
    ? 'تذكرت كلمة المرور؟' : signingUp ? 'أمتلك حساباً بالفعل؟' : 'لا أملك حساباً؟';
  $account('#account-mode-switch').textContent = signingUp || resetting ? 'تسجيل الدخول' : 'إنشاء حساب';
  $account('#account-password').autocomplete = signingUp ? 'new-password' : 'current-password';
  $account('#reset-password').hidden = signingUp || resetting;
  $account('#account-google-signin').hidden = resetting;
}

function clearAccountEmailError() {
  const email = $account('#account-email');
  const group = $account('#account-email-group');
  email.setAttribute('aria-invalid', 'false');
  group.classList.remove('is-empty', 'is-invalid');
  $account('#account-email-warning').hidden = true;
  $account('#account-email-error').hidden = true;
  $account('#account-email-error').textContent = '';
}

function clearAccountPasswordError() {
  const password = $account('#account-password');
  const group = $account('#account-password-group');
  password.setAttribute('aria-invalid', 'false');
  group.classList.remove('is-empty', 'is-invalid');
  $account('#account-password-warning').hidden = true;
  $account('#account-password-error').hidden = true;
  $account('#account-password-error').textContent = '';
}

function validateAccountEmail() {
  const email = $account('#account-email');
  const group = $account('#account-email-group');
  const isEmpty = !email.value.trim();
  const isValid = !isEmpty && email.checkValidity();
  const message = isEmpty
    ? 'يرجى إدخال البريد الإلكتروني.'
    : isValid ? '' : 'الرجاء كتابة البريد الإلكتروني بشكل صحيح.';

  group.classList.toggle('is-empty', isEmpty);
  group.classList.toggle('is-invalid', !isEmpty && !isValid);
  email.setAttribute('aria-invalid', String(!isValid));
  $account('#account-email-warning').hidden = isValid;
  $account('#account-email-error').textContent = message;
  $account('#account-email-error').hidden = isValid;
  return isValid;
}

function validateAccountPassword() {
  const password = $account('#account-password');
  const group = $account('#account-password-group');
  const isEmpty = password.value.length === 0;
  const isValid = !isEmpty && password.value.length >= password.minLength;
  const message = isEmpty
    ? 'يرجى إدخال كلمة المرور.'
    : isValid ? '' : `يجب أن تتكون كلمة المرور من ${password.minLength} أحرف على الأقل.`;

  group.classList.toggle('is-empty', isEmpty);
  group.classList.toggle('is-invalid', !isEmpty && !isValid);
  password.setAttribute('aria-invalid', String(!isValid));
  $account('#account-password-warning').hidden = isValid;
  $account('#account-password-error').textContent = message;
  $account('#account-password-error').hidden = isValid;
  return isValid;
}

function firebaseErrorMessage(error) {
  if (error && ['SketchLimeError', 'SketchLimeProjectError'].includes(error.name)) return error.message;
  const code = error && error.code ? error.code : '';
  const messages = {
    'auth/email-already-in-use': 'هذا البريد مسجّل بالفعل. سجّل الدخول بدلاً من إنشاء حساب جديد.',
    'auth/invalid-email': 'صيغة البريد الإلكتروني غير صحيحة.',
    'auth/weak-password': 'كلمة المرور ضعيفة؛ استخدم ثمانية أحرف على الأقل.',
    'auth/invalid-credential': 'البريد أو كلمة المرور غير صحيحة.',
    'auth/popup-closed-by-user': 'أُغلقت نافذة تسجيل الدخول عبر Google قبل اكتمال العملية.',
    'auth/popup-blocked': 'اسمح بالنوافذ المنبثقة لهذا الموقع ثم حاول تسجيل الدخول عبر Google مجدداً.',
    'auth/unauthorized-domain': 'أضف نطاق الموقع إلى النطاقات المسموح بها في إعدادات Firebase Authentication.',
    'auth/user-not-found': 'لا يوجد حساب بهذا البريد.',
    'auth/wrong-password': 'كلمة المرور غير صحيحة.',
    'auth/too-many-requests': 'محاولات كثيرة. انتظر قليلاً ثم حاول مجدداً.',
    'auth/operation-not-allowed': 'فعّل طريقة تسجيل الدخول المطلوبة من إعدادات Firebase Authentication.',
    'auth/network-request-failed': 'تعذر الاتصال بـ Firebase. تحقق من الإنترنت والنطاق المسموح في إعدادات Firebase.',
    'firestore/permission-denied': 'رفضت قواعد Firestore العملية. انشر القواعد الموجودة في firestore.rules.',
    'firestore/failed-precondition': 'لم يتم إعداد Firestore بعد. أنشئ قاعدة بيانات Firestore في مشروع Firebase.',
    'permission-denied': 'رفضت قواعد Firestore العملية. انشر القواعد الموجودة في firestore.rules.'
  };
  if (messages[code]) return messages[code];
  if (error && error.message === 'FIREBASE_CONFIG_MISSING') return getSetupMessage();
  if (error && error.message === 'FIREBASE_REQUIRES_HTTP') return getSetupMessage();
  return `تعذر إكمال العملية${code ? ` (${code})` : ''}. راجع إعداد Firebase والاتصال.`;
}

async function initializeFirebase() {
  if (firebaseClient) return firebaseClient;
  if (firebaseClientPromise) return firebaseClientPromise;
  firebaseClientPromise = (async () => {
    if (!hasFirebaseConfig()) throw new Error('FIREBASE_CONFIG_MISSING');
    if (!['http:', 'https:'].includes(window.location.protocol)) throw new Error('FIREBASE_REQUIRES_HTTP');

    const sdkBase = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}`;
    const [appSdk, authSdk, firestoreSdk] = await Promise.all([
      import(`${sdkBase}/firebase-app.js`),
      import(`${sdkBase}/firebase-auth.js`),
      import(`${sdkBase}/firebase-firestore.js`)
    ]);
    const app = appSdk.getApps().find((item) => item.name === '[DEFAULT]') || appSdk.initializeApp(firebaseConfig);
    const auth = authSdk.getAuth(app);
    const db = firestoreSdk.getFirestore(app);
    firebaseClient = { auth, authSdk, db, firestoreSdk };
    authSdk.onAuthStateChanged(auth, (user) => {
      currentUser = user;
      updateAccountView();
      if (user && !$account('#cloud-status').textContent) {
        setCloudStatus('يمكنك حفظ المشروع الحالي أو استعادة النسخة الموجودة في حسابك.');
      }
    });
    return firebaseClient;
  })();
  try {
    return await firebaseClientPromise;
  } catch (error) {
    firebaseClientPromise = null;
    throw error;
  }
}

function setAuthBusy(isBusy) {
  const canUseFirebase = hasFirebaseConfig() && ['http:', 'https:'].includes(window.location.protocol);
  const signedIn = Boolean(currentUser);
  const hasActiveProject = Boolean(window.SketchLimeProjects && window.SketchLimeProjects.hasActiveProject());
  $account('#account-email').disabled = isBusy || !canUseFirebase;
  $account('#account-password').disabled = isBusy || !canUseFirebase;
  $account('#account-password-toggle').disabled = isBusy;
  $account('#account-submit').disabled = isBusy || !canUseFirebase;
  $account('#account-google-signin').disabled = isBusy || !canUseFirebase;
  $account('#account-mode-switch').disabled = isBusy || !canUseFirebase;
  $account('#reset-password').disabled = isBusy || !canUseFirebase;
  $account('#cloud-save').disabled = isBusy || !signedIn || !hasActiveProject;
  $account('#cloud-restore').disabled = isBusy || !signedIn;
  $account('#account-signout').disabled = isBusy || !signedIn;
}

async function openAccountDialog() {
  updateAccountView();
  const canUseFirebase = hasFirebaseConfig() && ['http:', 'https:'].includes(window.location.protocol);
  $account('#account-config-status').textContent = getSetupMessage();
  $account('#account-config-status').hidden = canUseFirebase;
  setAuthBusy(false);
  setAccountStatus('', false);
  const dialog = $account('#account-dialog');
  if (!dialog.open) {
    dialog.showModal();
    document.documentElement.classList.add('account-dialog-open');
  }
  if (!hasFirebaseConfig() || !['http:', 'https:'].includes(window.location.protocol)) return;
  try {
    await initializeFirebase();
  } catch (error) {
    setAccountStatus(firebaseErrorMessage(error), true);
  }
}

async function submitAccountForm(event) {
  event.preventDefault();
  accountFormValidationAttempted = true;
  if (!validateAccountEmail()) {
    $account('#account-email').focus();
    return;
  }
  if (authMode !== 'reset' && !validateAccountPassword()) {
    $account('#account-password').focus();
    return;
  }
  if (!$account('#account-form').reportValidity()) return;
  const email = $account('#account-email').value.trim();
  const password = $account('#account-password').value;
  setAuthBusy(true);
  setAccountStatus('', false);
  try {
    const client = await initializeFirebase();
    if (authMode === 'reset') {
      await client.authSdk.sendPasswordResetEmail(client.auth, email);
      setAccountStatus('أرسل Firebase رابط استعادة كلمة المرور إلى بريدك.', false);
    } else if (authMode === 'signup') {
      await client.authSdk.createUserWithEmailAndPassword(client.auth, email, password);
      setAccountStatus('تم إنشاء الحساب وتسجيل الدخول.', false);
    } else {
      await client.authSdk.signInWithEmailAndPassword(client.auth, email, password);
      setAccountStatus('تم تسجيل الدخول.', false);
    }
  } catch (error) {
    setAccountStatus(firebaseErrorMessage(error), true);
  } finally {
    setAuthBusy(false);
  }
}

async function signInWithGoogle() {
  setAuthBusy(true);
  setAccountStatus('', false);
  try {
    const client = await initializeFirebase();
    const provider = new client.authSdk.GoogleAuthProvider();
    await client.authSdk.signInWithPopup(client.auth, provider);
  } catch (error) {
    setAccountStatus(firebaseErrorMessage(error), true);
  } finally {
    setAuthBusy(false);
  }
}

function getCurrentProjectDocument(client) {
  if (!currentUser) throw localError('يجب تسجيل الدخول أولاً.');
  return client.firestoreSdk.doc(client.db, 'users', currentUser.uid, 'projects', 'current');
}

async function saveProjectToCloud() {
  if (!window.SketchLimeProjects || !window.SketchLimeProjects.hasActiveProject()) {
    setCloudStatus('أنشئ مشروعاً أو افتح مشروعاً من قائمتك قبل حفظه في الحساب.', true);
    return;
  }
  setAuthBusy(true);
  setCloudStatus('', false);
  try {
    const client = await initializeFirebase();
    const projectRef = getCurrentProjectDocument(client);
    const existing = await client.firestoreSdk.getDoc(projectRef);
    if (existing.exists() && !window.confirm('سيستبدل الحفظ السحابي النسخة السابقة لهذا الحساب. هل تريد المتابعة؟')) {
      setCloudStatus('أُلغي الحفظ؛ لم تتغير النسخة السحابية.', false);
      return;
    }
    const project = window.SketchLime.getState();
    const size = new TextEncoder().encode(JSON.stringify(project)).length;
    if (size > 850000) throw localError('حجم المشروع كبير جداً للحفظ السحابي. قلّل محتوى المشروع ثم حاول مجدداً.');
    await client.firestoreSdk.setDoc(projectRef, {
      schemaVersion: 1,
      project,
      updatedAt: client.firestoreSdk.serverTimestamp()
    });
    setCloudStatus('تم حفظ المشروع في حسابك السحابي.', false);
  } catch (error) {
    setCloudStatus(firebaseErrorMessage(error), true);
  } finally {
    setAuthBusy(false);
  }
}

async function restoreProjectFromCloud() {
  setAuthBusy(true);
  setCloudStatus('', false);
  try {
    const client = await initializeFirebase();
    const snapshot = await client.firestoreSdk.getDoc(getCurrentProjectDocument(client));
    if (!snapshot.exists()) {
      setCloudStatus('لا توجد نسخة محفوظة لهذا الحساب بعد.', false);
      return;
    }
    if (!window.confirm('ستُضاف النسخة السحابية كمشروع جديد دون حذف مشاريع هذا الجهاز. هل تريد المتابعة؟')) {
      setCloudStatus('أُلغيت الاستعادة؛ لم يتغير المشروع الحالي.', false);
      return;
    }
    const record = snapshot.data();
    if (record.schemaVersion !== 1 || !record.project || typeof record.project !== 'object') {
      throw localError('صيغة النسخة السحابية غير مدعومة أو تالفة.');
    }
    if (window.SketchLimeProjects) window.SketchLimeProjects.importFromCloud(record.project);
    else window.SketchLime.restoreProject(record.project);
    setCloudStatus('تمت استعادة المشروع وحفظه على هذا الجهاز.', false);
  } catch (error) {
    setCloudStatus(firebaseErrorMessage(error), true);
  } finally {
    setAuthBusy(false);
  }
}

async function signOutAccount() {
  setAuthBusy(true);
  try {
    const client = await initializeFirebase();
    await client.authSdk.signOut(client.auth);
    setAccountStatus('تم تسجيل الخروج. تبقى نسخة هذا الجهاز محفوظة محلياً.', false);
    setCloudStatus('', false);
  } catch (error) {
    setCloudStatus(firebaseErrorMessage(error), true);
  } finally {
    setAuthBusy(false);
  }
}

document.querySelectorAll('[data-open-account]').forEach((button) => {
  button.addEventListener('click', openAccountDialog);
});
$account('#close-account-dialog').addEventListener('click', () => $account('#account-dialog').close());
$account('#account-dialog').addEventListener('close', () => {
  document.documentElement.classList.remove('account-dialog-open');
});
$account('#account-form').addEventListener('submit', submitAccountForm);
$account('#account-email').addEventListener('input', clearAccountEmailError);
$account('#account-email').addEventListener('blur', () => {
  if (accountFormValidationAttempted || $account('#account-email').value.trim()) validateAccountEmail();
});
$account('#account-password').addEventListener('input', clearAccountPasswordError);
$account('#account-password').addEventListener('blur', () => {
  if (accountFormValidationAttempted || $account('#account-password').value.length > 0) validateAccountPassword();
});
$account('#account-google-signin').addEventListener('click', signInWithGoogle);
$account('#account-mode-switch').addEventListener('click', () => {
  authMode = authMode === 'signup' || authMode === 'reset' ? 'signin' : 'signup';
  accountFormValidationAttempted = false;
  clearAccountEmailError();
  clearAccountPasswordError();
  renderAuthMode();
  setAccountStatus('', false);
});
$account('#reset-password').addEventListener('click', () => {
  authMode = 'reset';
  accountFormValidationAttempted = false;
  clearAccountEmailError();
  clearAccountPasswordError();
  const password = $account('#account-password');
  password.value = '';
  password.type = 'password';
  $account('#account-password-icon').src = 'imgs/Visibility_1.png';
  $account('#account-password-toggle').setAttribute('aria-label', 'إظهار كلمة المرور');
  $account('#account-password-toggle').setAttribute('aria-pressed', 'false');
  renderAuthMode();
  setAccountStatus('', false);
  $account('#account-email').focus();
});
$account('#account-password-toggle').addEventListener('click', () => {
  const password = $account('#account-password');
  const visible = password.type === 'password';
  password.type = visible ? 'text' : 'password';
  $account('#account-password-icon').src = visible ? 'imgs/Visibility_2.png' : 'imgs/Visibility_1.png';
  $account('#account-password-toggle').setAttribute('aria-label', visible ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور');
  $account('#account-password-toggle').setAttribute('aria-pressed', String(visible));
});
$account('#cloud-save').addEventListener('click', saveProjectToCloud);
$account('#cloud-restore').addEventListener('click', restoreProjectFromCloud);
$account('#account-signout').addEventListener('click', signOutAccount);
updateAccountView();
