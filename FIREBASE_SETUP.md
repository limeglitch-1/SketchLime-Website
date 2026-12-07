# ربط Firebase في SketchLime

يعمل الحساب السحابي اختيارياً؛ يظل الحفظ المحلي متاحاً دون تسجيل دخول. عند تسجيل الدخول، يُحفظ مشروع واحد لكل حساب فقط عند الضغط على «حفظ في حسابي»، وتُستبدل النسخة المحلية عند اختيار «استعادة من حسابي».

## إعداد Firebase

1. أنشئ مشروعاً في [Firebase Console](https://console.firebase.google.com/) وأضف تطبيق ويب.
2. من **Authentication → Sign-in method** فعّل **Email/Password** و**Google**.
3. أنشئ قاعدة بيانات **Cloud Firestore**.
4. انسخ إعداد التطبيق الظاهر باسم `firebaseConfig` إلى `firebase-config.js`، مع قيم `apiKey` و`authDomain` و`projectId` و`appId`. لا تضع مفاتيح Service Account أو بيانات Admin SDK في الموقع.
5. انشر محتوى `firestore.rules` من صفحة **Firestore → Rules** في Firebase Console.
6. شغّل الموقع على نطاق HTTP/HTTPS، وأضف النطاق إلى **Authentication → Settings → Authorized domains**. فتح `index.html` مباشرةً كملف لا يسمح باتصال Firebase.

تُخزّن النسخة في `users/{uid}/projects/current`، وتسمح القواعد لذلك المستخدم وحده بقراءتها وتحديثها. إعداد الويب `firebaseConfig` ليس مفتاح Admin؛ قواعد Firestore هي التي تحمي بيانات الحسابات.

## بيانات الاعتماد

إعداد تطبيق الويب موجود في `firebase-config.js`. هذه القيم مخصصة لواجهة الويب وليست بديلاً عن قواعد Firestore. لا تضف كلمة مرور أو مفتاح Service Account أو ملف مفتاح خاص إلى ملفات الموقع.
