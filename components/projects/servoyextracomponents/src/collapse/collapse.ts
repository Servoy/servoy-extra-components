import { Component, SimpleChanges, ChangeDetectionStrategy, TemplateRef, inject, input, output, contentChild } from '@angular/core';
import { NgStyle, NgTemplateOutlet } from '@angular/common';
import { ServoyBaseComponent, ServoyPublicModule, ServoyPublicService, ICustomObjectValue } from '@servoy/public';
import { NgbCollapse } from '@ng-bootstrap/ng-bootstrap';
import { DOCUMENT } from '@angular/common';

@Component({
    selector: 'servoyextra-collapse',
    templateUrl: './collapse.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    standalone: true,
    imports: [NgStyle, NgTemplateOutlet, NgbCollapse, ServoyPublicModule]
})

export class ServoyExtraCollapse extends ServoyBaseComponent<HTMLDivElement>{

	//model
	readonly styleClass = input<string>(undefined as any);
	readonly tabSeq = input<number>(undefined as any);
	readonly collapsibles = input<Collapsible[]>(undefined as any);
	readonly collapsiblesChange = output<Collapsible[]>();
	readonly accordionMode = input<boolean>(undefined as any);
	readonly expandedIndices = input<number[]>(undefined as any);

	//handlers
	readonly onCollapsibleShown = input<((event: Event, collapsible: Collapsible, collapsibleIndex: number) => void) | undefined>(undefined);
	readonly onCollapsibleHidden = input<((event: Event, collapsible: Collapsible, collapsibleIndex: number) => void) | undefined>(undefined);
	readonly onHeaderClicked = input<((event: Event, collapsible: Collapsible, collapsibleIndex: number, dataTarget: string) => Promise<boolean>) | undefined>(undefined);
	readonly onHeaderDoubleClicked = input<((event: Event, collapsible: Collapsible, collapsibleIndex: number, dataTarget: string) => Promise<boolean>) | undefined>(undefined);
	readonly onCardClicked = input<((event: Event, card: Card, collapsible: Collapsible, cardIndex: number, collapsibleIndex: number, dataTarget: string) => void) | undefined>(undefined);


	readonly templateRef = contentChild(TemplateRef);

	preventSingleClick = false;
	timer: any;
	delay!: Number;

	private document = inject(DOCUMENT);
	private servoyPublic = inject(ServoyPublicService);

	constructor() {
		super();
	}

	svyOnInit() {
		super.svyOnInit();
		//get form states and fix possible accordionMode misconfiguration
		let openedCollapseFound = false;
		const collapsibles = this.collapsibles();
        if (collapsibles) {
            this.checkIfCollapsibleHaveUniqueIds(collapsibles);
			for (let x = 0; x < collapsibles.length; x++) {
				const collapsible = collapsibles[x];

				const expandedIndices = this.expandedIndices();
                if (expandedIndices && expandedIndices.indexOf(x) !== -1) {
					//should be expanded
					if (!this.accordionMode() || !openedCollapseFound) {
						//when not in accordionMode or no collapse is yet expanded
						collapsible.isCollapsed = false;
						openedCollapseFound = true;
					} else {
						collapsible.isCollapsed = true;
					}
				}
				if (collapsible.form) {
					this.getFormState(collapsible.form, collapsible, !collapsible.isCollapsed,true);
				}
			}
		}
	}

	svyOnChanges(changes: SimpleChanges) {
		super.svyOnChanges(changes);
		const collapsibles = this.collapsibles();
        if (collapsibles) {
            this.checkIfCollapsibleHaveUniqueIds(collapsibles);
			for (const collapsible of collapsibles) {
				if (collapsible.form) {
					this.getFormState(collapsible.form, collapsible, !collapsible.isCollapsed,true);
				}
				if (collapsible.cards) {
					for (const card of collapsible.cards) {
						if (card.form) {
							this.getFormState(card.form, card, !collapsible.isCollapsed,false);
						}
					}
				}
			}
		}
	}

	toggle(index: number) {
		if (!index) {
			index = 0;
		}
		const collapsible = this.getCollapsible(index);
        this.closeOrOpenCollapsiblesAfterClick(null as any, index, collapsible, collapsible.isCollapsed);
	}

	show(index: number) {
		if (!index) {
			index = 0;
		}
        this.closeOrOpenCollapsiblesAfterClick(null as any, index, this.collapsibles()![index], true);
		this.cdRef.detectChanges();
		// show() is called from scripting, the opened collapsible can be outside the visible area: scroll it into view
		// (after the render, so a collapsible closed above it by accordion mode no longer takes up space)
		setTimeout(() => {
			const collapsibleElement = this.document.getElementById(this.servoyApi().getMarkupId() + '-' + index);
			collapsibleElement?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
		});
	}

	hide(index: number) {
		if (!index) {
			index = 0;
		}
        this.closeOrOpenCollapsiblesAfterClick(null as any, index, this.collapsibles()![index], false);
	}

	/**
	 * onClick handler setting the collapsible state and possibly calling handlers
	 */
	onClick(e: Event) {
		this.preventSingleClick = false;
		this.timer = setTimeout(() => {
			if (!this.preventSingleClick) {
				e.stopPropagation();
				e.preventDefault();

				this.handleHeaderClickEvent(e, this.onHeaderClicked()!);
			}
		}, 300);
	}

	onDoubleClick(e: Event) {
		e.stopPropagation();
		e.preventDefault();

		this.preventSingleClick = true;
		clearTimeout(this.timer);

		this.handleHeaderClickEvent(e, this.onHeaderDoubleClicked()!);
	}
	
	handleHeaderClickEvent(e: Event, handlerFunction: (e: Event, collapsible: Collapsible, collapsibleIndex: number, dataTarget: string) => Promise<boolean>) {
		const collapsibleIndex = parseInt((e.target as Element).closest('.svy-collapse-collapsible')!.getAttribute('id')!.split('-')[1], 10);
		const collapsible = this.collapsibles()![collapsibleIndex];
		const previousState = collapsible.isCollapsed;

		if (handlerFunction) {

			const dataTarget = (e.target as HTMLElement).closest('[data-target]');
			handlerFunction(e, collapsible, collapsibleIndex, dataTarget ? dataTarget.getAttribute('data-target')! : null as any)
				.then((result) => {
					if (result !== false) {
						const collapsibleElement = this.getCollapsible(collapsibleIndex);
						this.setCollapsedState(collapsibleIndex, !previousState);
						if (!collapsibleElement.form && !collapsibleElement.cards) {
							this.cdRef.detectChanges();
						}
						this.closeOrOpenCollapsiblesAfterClick(e, collapsibleIndex, collapsible, previousState);
					}
				});
		} else {
			this.closeOrOpenCollapsiblesAfterClick(e, collapsibleIndex, collapsible, previousState);
		}
	}
	
	closeOrOpenCollapsiblesAfterClick(e: Event, collapsibleIndex: number, collapsible: Collapsible, previousState: boolean) {
        const [closedCollapsible, closedIndex] = this.setCollapsedState(collapsibleIndex, !previousState);
        const onCollapsibleHidden = this.onCollapsibleHidden();
        if (closedCollapsible !== null && closedIndex !== null && onCollapsibleHidden) {
            // this block only executes when there was a close due to accordion mode.
            onCollapsibleHidden(e, closedCollapsible, closedIndex);
        }
        const onCollapsibleShown = this.onCollapsibleShown();
        if (previousState === true && onCollapsibleShown) {
            onCollapsibleShown(e, collapsible, collapsibleIndex);
        } else if (previousState !== true && onCollapsibleHidden) {
            onCollapsibleHidden(e, collapsible, collapsibleIndex);
        }
	}

	onCardClick(e: Event, cardIndex: number, collapsibleIndex: number) {
        const onCardClicked = this.onCardClicked();
        if (onCardClicked) {
            const collapsible = this.getCollapsible(collapsibleIndex);
            const dataTarget = (e.target as HTMLElement).closest('[data-target]');
            if (collapsible.cards && collapsible.cards[cardIndex]) {
                onCardClicked(e, collapsible.cards[cardIndex], collapsible, cardIndex, collapsibleIndex, dataTarget ? dataTarget.getAttribute('data-target')! : null as any);
            } else {
                onCardClicked(e, null as any, collapsible, cardIndex, collapsibleIndex, dataTarget ? dataTarget.getAttribute('data-target')! : null as any);
            }
        }
	}

	getFormIfVisible(collapse: Collapsible) {
		if (collapse && collapse.form && !collapse.isCollapsed && collapse.formIsVisibleServerSide) {
			return collapse.form;
		} else {
			return '';
		}
	}

	getCardFormIfVisible(collapse: Collapsible, card: Card) {
		if (collapse && card.form && !collapse.isCollapsed && collapse.formIsVisibleServerSide) {
			return card.form;
		} else {
			return '';
		}
	}

	getFormStyle(formToGet: string) {
		const style: any = {};
		if (formToGet && this.servoyPublic) {
			const formCache = this.servoyPublic.getFormCacheByName(formToGet);
			if (formCache) {
				if (formCache.absolute === true) {
					style['height'] = formCache.size.height + 'px';
				} else if (!formCache.absolute) {
					//responsive layout: the form sizes to its content at runtime, so the design-time
					//height can legitimately be 0. Only impose a fixed min-/max-height when the form
					//cache reports a real (non-zero) height. When it is 0 we leave the container
					//unconstrained so content (e.g. a data grid) is not clipped to fewer rows.
					if (formCache.size != null && formCache.size.height > 0) {
						style['min-height'] = formCache.size.height + 'px';
						style['max-height'] = formCache.size.height + 'px';
					}
				}
			}
		}
		//return a cached reference when the computed style is unchanged, so [ngStyle] does not
		//see a new object every change-detection pass (avoids ExpressionChangedAfterItHasBeenCheckedError)
		return this.getCachedFormStyle(formToGet, style);
	}

	private formStyleCache = new Map<string, any>();

	private getCachedFormStyle(formToGet: string, style: any) {
		const key = formToGet || '';
		const cached = this.formStyleCache.get(key);
		if (cached && this.isSameStyle(cached, style)) {
			return cached;
		}
		this.formStyleCache.set(key, style);
		return style;
	}

	private isSameStyle(a: any, b: any): boolean {
		const aKeys = Object.keys(a);
		const bKeys = Object.keys(b);
		if (aKeys.length !== bKeys.length) {
			return false;
		}
		return aKeys.every((k) => a[k] === b[k]);
	}

	isTrustedHTML(): boolean {
		if (this.servoyApi().trustAsHtml()) {
			return true;
		}
		return false;
	}

	private notifyChange(_index: number) {
        // COMMENTED OUT: the following 2 lines are using internal state in a component impl; it should not happen; the correct approach is below...
		//(this.collapsibles()![index] as any).getStateHolder().getChangedKeys().add('isCollapsed');
		//(this.collapsibles()![index] as any).getStateHolder().notifyChangeListener();
        
        // COMMENTED OUT as well: it happens automatically because "collapsibles" has "pushToServer": "shallow" in the .spec file, and
        // that cascades to it's nested subprops; so the internal json_object_converter proxy sees the "isCollapsed" change and does
        // mark dirty + notify change that triggers through the array prop and calls emit automatically...
        // 
        // this manual triggering via emit would only be needed if "isCollapsed" sub-prop. would be just "pushToServer": "allow"
        // the manual markSubPropertyAsHavingDeepChanges would only be needed if "isCollapsed" would be a JS object typed as 'object' in the spec
        //    and it would not change by reference but something inside it (which is not the case - it's a simple boolean)
        //this.collapsibles()![index].markSubPropertyAsHavingDeepChanges?.('isCollapsed');
		//this.collapsiblesChange.emit(this.collapsibles()!);
	}

	/**
	 * Sets the collapsed state of the collapsible with the given index
	 */
	private setCollapsedState(index: number, state: boolean) {
		const collapsibleToChange = this.getCollapsible(index);
		let accordionClosedCollapsible: any[] = [null, null];
		if (this.accordionMode() && state === false) {
			for (let i = 0; i < this.collapsibles()!.length; i++) {
				const otherCollapse = this.getCollapsible(i);
				//if another collapsible is open, close that
				if (i !== index && !otherCollapse.isCollapsed) {
					otherCollapse.isCollapsed = true;
					this.collapse(i, true);  //$NON-NLS-1$
					if (otherCollapse.form) {
						//a form needs to be hidden
						this.servoyApi().hideForm(otherCollapse.form, otherCollapse.relationName);
						this.notifyChange(index);
					} else if (otherCollapse.cards) {
						//maybe cards have forms to hide
						this.toggleCardVisibility(otherCollapse.cards, true);
						this.notifyChange(index);
					}
					accordionClosedCollapsible = [otherCollapse, i];
				}
			}
		}
		//toggle form visibility
		if (collapsibleToChange.form) {
			if (state === false) {
				this.servoyApi().formWillShow(collapsibleToChange.form, collapsibleToChange.relationName).then(() => {
					this.collapsibles()![index].isCollapsed = state;
					this.collapsibles()![index].formIsVisibleServerSide = true;
					this.cdRef.detectChanges();
					this.notifyChange(index);
				});
			} else if (state === true) {
				this.servoyApi().hideForm(collapsibleToChange.form, collapsibleToChange.relationName).then(() => {
					this.collapsibles()![index].isCollapsed = state;
					this.collapsibles()![index].formIsVisibleServerSide = false;
					this.cdRef.detectChanges();
					this.notifyChange(index);
				});
			}
            if (collapsibleToChange.cards) {
                this.toggleFormVisibilityOnCards(collapsibleToChange.cards, state, index);
            }
		} else if (collapsibleToChange.cards) {
			this.toggleFormVisibilityOnCards(collapsibleToChange.cards, state, index);
		} else {
			this.collapsibles()![index].isCollapsed = state;
			this.notifyChange(index);
		}
		return accordionClosedCollapsible;
	}
    
    private toggleFormVisibilityOnCards(cards: Card[], state: boolean, index: number) {
        this.toggleCardVisibility(cards, state).then(() => {
            this.collapsibles()![index].isCollapsed = state;
			this.collapsibles()![index].formIsVisibleServerSide = !state;
            this.cdRef.detectChanges();
            this.notifyChange(index);
        }); 
    }

	/**
	 * Returns the collapsible at the given index
	 * return {{form: String, cards: Array}}
	 */
	private getCollapsible(index: number) {
		return this.collapsibles()![index];
	}

	/**
	 * param {Array<{form: String}>} cardsArray
	 * param {String} state
	 * Shows/Hides forms when a card containing a form becomes visible / not visible
	 */
	private toggleCardVisibility(cardsArray: Card[], state: boolean) {
		return Promise.all(cardsArray.map((card) => {
			this.toggleFormVisibility(card, state);
		}));
	}

	private toggleFormVisibility(card: Card, state: boolean) {
		if (card.form) {
			if (state === false) {
				return this.servoyApi().formWillShow(card.form);
			} else {
				return this.servoyApi().hideForm(card.form);
			}
		} else {
			return true;
		}
	}

	/**
	 * Calls collapse method for the collapsible with the given index
	 */
	private collapse(index: number, state: boolean) {
		//set collapse state
		this.getCollapsibleElement(index, 'collapsible').isCollapse = state;
	}

	/**
	 * Returns the element containing the suffix (collapsible or header)
	 */
	private getCollapsibleElement(index: number, suffix: string): any {
		if (!(index >= 0)) {
			index = 0;
		}
		const myElem = this.document.getElementById(this.servoyApi().getMarkupId() + '-' + index + '-' + suffix); //$NON-NLS-1$ //$NON-NLS-2$ //$NON-NLS-3$;
		return myElem;
	}

	/**
	 * Loads a form's absoluteLayout property and its properties to be able to obtain the design size
	 */
	private getFormState(form: string, collapsibleOrCard: Collapsible | Card, formWillShow: boolean,setFormVisibleServerSide? : boolean) {
		if (formWillShow) {
			this.servoyApi().formWillShow(form, ('relationName' in collapsibleOrCard) ? collapsibleOrCard.relationName : null as any).then(() => {
				let changed = false;
				if (setFormVisibleServerSide) {
				    (collapsibleOrCard as Collapsible).formIsVisibleServerSide = true;
					changed = true;
				}
				const formCache = this.servoyPublic.getFormCacheByName(form);
				if (formCache && formCache.absolute) {
					collapsibleOrCard.minResponsiveHeight = formCache.size.height;
					collapsibleOrCard.maxResponsiveHeight = formCache.size.height;
					changed = true;
				}
				if (changed){
					this.cdRef.detectChanges();
				} 
			});
		}
	}
    
    private checkIfCollapsibleHaveUniqueIds(collapsibles: any): boolean {
        if (!collapsibles || collapsibles.length === 0) return false;

        let returnValue = false;
        const ids: any = {};
        for (const collapsible of collapsibles) {
            if (collapsible.collapsibleId) {
                if (ids[collapsible.collapsibleId]) {
                    ids[collapsible.collapsibleId] = false;
                } else {
                    ids[collapsible.collapsibleId] = true;
                }
            }
        }

        for (const id in ids) {
            if (ids[id] === false) {
                console.warn('Collapsible with ID "' + id + '" is not unique. Please ensure all IDs are unique.');
                returnValue = true;
            }
        }

        return returnValue;
    }
}

export interface Collapsible extends ICustomObjectValue {
	collapsibleId: string;
	isCollapsed: boolean;
	formIsVisibleServerSide: boolean;
	headerHtml: string;
	headerStyleClass: string;
	bodyStyleClass: string;
	collapsibleHtml: string;
	form: string;
	relationName: string;
	cards: Card[];
	styleClass: string;
	collapsedIconName: string;
	expandedIconName: string;
	iconLocation: string;
	minResponsiveHeight: number;
	maxResponsiveHeight: number;
}

export interface Card {
	cardId: string;
	contentHtml: string;
	form: string;
	minResponsiveHeight: number;
	maxResponsiveHeight: number;
	styleClass: string;
}
