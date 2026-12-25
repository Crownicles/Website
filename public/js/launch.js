/* The form of the homepage that keeps an address to announce the release of the app. */
(function () {
	"use strict";

	const form = document.querySelector("[data-launch]");
	if (!form) {
		return;
	}
	const texts = JSON.parse(form.querySelector("[data-launch-texts]").textContent);
	const status = form.querySelector("[data-launch-status]");
	const { email, website } = form.elements;
	const button = form.querySelector("button");

	function say(message, failed) {
		status.textContent = message;
		status.classList.toggle("launch__status--error", failed);
		email.toggleAttribute("aria-invalid", failed);
	}

	/** What went wrong, or null once the address is kept. */
	async function send() {
		if (!email.value.trim() || !email.checkValidity()) {
			return "invalidEmail";
		}
		try {
			const response = await fetch("/api/launch", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					email: email.value, website: website.value, lang: form.dataset.lang
				})
			});
			return response.ok ? null : (await response.json()).error;
		}
		catch {
			return "server";
		}
	}

	form.addEventListener("submit", async event => {
		event.preventDefault();
		button.disabled = true;
		const error = await send();
		button.disabled = false;
		if (error) {
			say(texts[error] ?? texts.server, true);
			email.focus();
			return;
		}
		form.classList.add("launch--done");
		say(texts.done, false);
	});
})();
