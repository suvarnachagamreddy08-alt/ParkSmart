
import { auth } from "./firebase.js";

import {
    createUserWithEmailAndPassword,
    updateProfile,
    sendEmailVerification
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

document.addEventListener("DOMContentLoaded", function () {

    const signupForm = document.getElementById("signupForm");
    const signupMessage = document.getElementById("signupMessage");

    signupForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const name = document.getElementById("signupName").value.trim();
        const email = document.getElementById("signupEmail").value.trim();
        const password = document.getElementById("signupPassword").value;
        const confirmPassword = document.getElementById("confirmPassword").value;

        if (password !== confirmPassword) {
            signupMessage.textContent = "Passwords do not match!";
            signupMessage.style.color = "red";
            return;
        }

        if (password.length < 6) {
            signupMessage.textContent =
                "Password must contain at least 6 characters.";
            signupMessage.style.color = "red";
            return;
        }

        try {

            signupMessage.textContent = "Creating your account...";
            signupMessage.style.color = "blue";

            const userCredential = await createUserWithEmailAndPassword(
                auth,
                email,
                password
            );

            await updateProfile(userCredential.user, {
                displayName: name
            });

            await sendEmailVerification(userCredential.user);

            signupMessage.textContent =
                "Account created! Verification link sent to your email. Please verify your email.";

            signupMessage.style.color = "green";

            signupForm.reset();

        } catch (error) {

            signupMessage.style.color = "red";

            if (error.code === "auth/email-already-in-use") {
                signupMessage.textContent =
                    "This email is already registered.";
            } else if (error.code === "auth/invalid-email") {
                signupMessage.textContent =
                    "Please enter a valid email.";
            } else if (error.code === "auth/weak-password") {
                signupMessage.textContent =
                    "Please choose a stronger password.";
            } else {
                signupMessage.textContent = error.message;
            }

            console.error(error);
        }

    });

});
