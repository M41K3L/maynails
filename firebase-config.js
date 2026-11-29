import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
	getFirestore,
	initializeFirestore,
	persistentLocalCache,
	persistentMultipleTabManager
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
	apiKey: "AIzaSyAMt-pkC7Uyu766bGuRlKlA9oSHzxjdkaA",
	authDomain: "maynails-studio.firebaseapp.com",
	projectId: "maynails-studio",
	storageBucket: "maynails-studio.firebasestorage.app",
	messagingSenderId: "606992287930",
	appId: "1:606992287930:web:7307a3f615a3b8ca895a83",
	measurementId: "G-RCQLSRG543"
};

export const firebaseApp = initializeApp(firebaseConfig);
let firestore;
try {
	firestore = initializeFirestore(firebaseApp, {
		localCache: persistentLocalCache({
			tabManager: persistentMultipleTabManager()
		}),
		experimentalForceLongPolling: true
	});
} catch (error) {
	console.warn("No se pudo inicializar Firestore con long polling; se usará la configuración predeterminada.", error);
	firestore = getFirestore(firebaseApp);
}

export const db = firestore;
