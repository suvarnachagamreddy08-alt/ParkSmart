
import { auth } from "./firebase.js";

import {
    signInWithEmailAndPassword,
    sendPasswordResetEmail,
    sendEmailVerification,
    reload,
    signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

document.addEventListener("DOMContentLoaded", function () {

    const loginForm = document.getElementById("loginForm");
    const loginMessage = document.getElementById("loginMessage");
    const forgotPassword = document.getElementById("forgotPassword");

    loginForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const email = document.getElementById("loginEmail").value.trim();
        const password = document.getElementById("loginPassword").value;

        loginMessage.textContent = "Please wait...";
        loginMessage.style.color = "blue";

        try {
            const userCredential = await signInWithEmailAndPassword(
                auth, email, password
            );

            await reload(userCredential.user);

            if (!userCredential.user.emailVerified) {

                await sendEmailVerification(userCredential.user);
                await signOut(auth);

                loginMessage.textContent =
                    "Verification email sent again! Check your Gmail Inbox and Spam folder.";

                loginMessage.style.color = "red";
                return;
            }

            loginMessage.textContent = "Login successful! Welcome to ParkSmart.";
            loginMessage.style.color = "green";

            setTimeout(function () {
                window.location.href = "index.html";
            }, 1500);

        } catch (error) {
            loginMessage.style.color = "red";

            if (error.code === "auth/invalid-credential") {
                loginMessage.textContent = "Incorrect email or password.";
            } else if (error.code === "auth/invalid-email") {
                loginMessage.textContent = "Please enter a valid email.";
            } else {
                loginMessage.textContent = error.message;
            }
        }
    });

    forgotPassword.addEventListener("click", async function (event) {
        event.preventDefault();

        const email = document.getElementById("loginEmail").value.trim();

        if (!email) {
            loginMessage.textContent = "Please enter your email address first.";
            loginMessage.style.color = "red";
            return;
        }

        try {
            await sendPasswordResetEmail(auth, email);
            loginMessage.textContent =
                "Password reset link sent! Please check your email.";
            loginMessage.style.color = "green";
        } catch (error) {
            loginMessage.textContent =
                "Unable to send reset email. Please check your email address.";
            loginMessage.style.color = "red";
        }
    });

});
