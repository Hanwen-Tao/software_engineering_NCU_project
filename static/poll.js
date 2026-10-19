(() => {
  const optionsElement = document.querySelector("#options");
  const voteForm = document.querySelector("#vote-form");
  const voteMessage = document.querySelector("#vote-message");
  const addForm = document.querySelector("#add-form");
  const addMessage = document.querySelector("#add-message");

  function render(snapshot) {
    const selected = document.querySelector('input[name="option_id"]:checked')?.value;
    optionsElement.replaceChildren(...snapshot.options.map((option) => {
      const row = document.createElement("div");
      row.className = "option-row";
      row.dataset.optionId = option.id;
      const label = document.createElement("label");
      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = "option_id";
      radio.value = option.id;
      radio.required = true;
      radio.checked = option.id === selected;
      const name = document.createElement("span");
      name.className = "option-name";
      name.textContent = option.name;
      label.append(radio, document.createTextNode(" "), name);
      const votes = document.createElement("span");
      votes.className = "votes";
      votes.textContent = `${option.votes} 票`;
      row.append(label, votes);
      return row;
    }));
  }

  voteForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    voteMessage.textContent = "";
    const optionId = new FormData(voteForm).get("option_id");
    if (!optionId) {
      voteMessage.textContent = "請先選擇一個選項。";
      return;
    }
    const response = await fetch("/api/vote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ option_id: optionId }),
    });
    const result = await response.json();
    if (!response.ok) {
      voteMessage.textContent = result.error;
      return;
    }
    render(result.poll);
    voteMessage.textContent = result.changed ? "投票已更新。" : "你的選擇沒有變更。";
  });

  addForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    addMessage.textContent = "";
    const response = await fetch("/api/options", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: new FormData(addForm).get("name") }),
    });
    const result = await response.json();
    if (!response.ok) {
      addMessage.textContent = result.error;
      return;
    }
    render(result.poll);
    addForm.reset();
    addMessage.textContent = "選項已新增。";
  });

  const events = new EventSource("/events");
  events.addEventListener("snapshot", (event) => render(JSON.parse(event.data)));
})();
