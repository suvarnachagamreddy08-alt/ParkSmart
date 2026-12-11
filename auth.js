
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
        // Refresh user verification status
        await reload(user);

        if (!user.emailVerified) {
            alert("Please verify your email before accessing ParkSmart.");

            await signOut(auth);
            window.location.replace("login.html");
            return;
        }

        const navbar = document.querySelector(".navbar");

        if (!navbar) return;

        // Hide Login button for logged-in users
        const loginButton = navbar.querySelector(
            'a[href="login.html"]'
        );

        if (loginButton) {
            loginButton.style.display = "none";
        }

        // Create separate user actions section
        let userActions = navbar.querySelector(".nav-user-actions");

        if (!userActions) {
            userActions = document.createElement("div");
            userActions.className = "nav-user-actions";
            navbar.appendChild(userActions);
        }

        // Welcome message
        let welcome = document.getElementById("welcomeUser");

        if (!welcome) {
            welcome = document.createElement("span");
            welcome.id = "welcomeUser";
            userActions.appendChild(welcome);
        }

        welcome.textContent =
            "Welcome, " + (user.displayName || user.email) + "!";

        // Logout button
        let logoutButton = document.getElementById("logoutBtn");

        if (!logoutButton) {
            logoutButton = document.createElement("button");

            logoutButton.id = "logoutBtn";
            logoutButton.className = "nav-btn logout-btn";
            logoutButton.type = "button";
            logoutButton.textContent = "Logout";

            logoutButton.addEventListener("click", async function () {

                try {
                    await signOut(auth);
                    window.location.replace("login.html");

                } catch (error) {
                    alert("Logout failed: " + error.message);
                }

            });

            userActions.appendChild(logoutButton);
        }

    } catch (error) {
        console.error("Authentication error:", error);

        alert("Unable to check email verification. Please try again.");
    }

});
