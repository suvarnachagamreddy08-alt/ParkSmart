
import { auth } from "./firebase.js";

import {
    onAuthStateChanged,
    signOut,
    reload
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

onAuthStateChanged(auth, async function (user) {

    if (!user) {
        window.location.replace("login.html");
        return;
    }

    try {
        // Get the latest email verification status
        await reload(user);

        if (!user.emailVerified) {
            alert("Please verify your email before accessing ParkSmart.");
            await signOut(auth);
            window.location.replace("login.html");
            return;
        }

        const navLinks = document.querySelector(".nav-links");

        if (navLinks) {

            // Welcome message
            if (!document.getElementById("welcomeUser")) {
                const welcomeItem = document.createElement("li");
                welcomeItem.id = "welcomeUser";

                const welcomeText = document.createElement("span");
                welcomeText.textContent =
                    "Welcome, " + (user.displayName || user.email) + "!";

                welcomeItem.appendChild(welcomeText);
                navLinks.appendChild(welcomeItem);
            }

            // Logout button
            if (!document.getElementById("logoutBtn")) {
                const logoutItem = document.createElement("li");

                const logoutButton = document.createElement("button");
                logoutButton.id = "logoutBtn";
                logoutButton.textContent = "Logout";
                logoutButton.className = "nav-btn";
                logoutButton.type = "button";

                logoutButton.addEventListener("click", async function () {
                    try {
                        await signOut(auth);
                        window.location.replace("login.html");
                    } catch (error) {
                        alert("Logout failed: " + error.message);
                    }
                });

                logoutItem.appendChild(logoutButton);
                navLinks.appendChild(logoutItem);
            }
        }

    } catch (error) {
        console.error("Authentication error:", error);
        alert("Unable to check email verification. Please try again.");
    }

});
