/** Builds an element. Texts are always set as text: a name can hold anything. */
export function element(tag, properties = {}, ...children) {
	const node = Object.assign(document.createElement(tag), properties);
	node.append(...children.filter(child => child !== null && child !== ""));
	return node;
}
