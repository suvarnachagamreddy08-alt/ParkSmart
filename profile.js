
import { auth } from "./firebase.js";

import {
    onAuthStateChanged,
    updateProfile,
    reload
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

document.addEventListener("DOMContentLoaded", function () {

    const profileForm = document.getElementById("profileForm");
    const profileName = document.getElementById("profileName");
    const profileEmail = document.getElementById("profileEmail");
    const profileMessage = document.getElementById("profileMessage");

    onAuthStateChanged(auth, async function (user) {

        if (!user) {
            window.location.replace("login.html");
            return;
        }

        await reload(user);

        if (!user.emailVerified) {
            window.location.replace("login.html");
            return;
        }

        profileName.value = user.displayName || "";
        profileEmail.value = user.email || "";

    });

    profileForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const user = auth.currentUser;
        const newName = profileName.value.trim();

        if (!user) {
            profileMessage.textContent = "Please login first.";
            profileMessage.style.color = "red";
            return;
        }

        if (newName.length < 2) {
            profileMessage.textContent = "Please enter a valid name.";
            profileMessage.style.color = "red";
            return;
        }

        try {
            profileMessage.textContent = "Updating profile...";
            profileMessage.style.color = "blue";

            await updateProfile(user, {
                displayName: newName
            });

            profileMessage.textContent =
                "Profile updated successfully!";
            profileMessage.style.color = "green";

        } catch (error) {
            profileMessage.textContent =
                "Unable to update profile. Please try again.";
            profileMessage.style.color = "red";
        }

    });

});
