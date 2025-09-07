# Uncan.AI V8 Development Process Guide

## 1. Core Philosophy: Modular, Parallel, and Territory-Based

This project operates on a modular development strategy. Instead of a single, monolithic codebase, we develop major components in isolated, parallel environments called **Territories**. This allows for focused development, independent testing, and a clean, stable `main` branch.

Each Territory is a Git worktree, a separate checkout of the repository linked to the main `.git` directory.

## 2. Roles and Responsibilities

There are two primary roles in this project:

### The Orchestrator (Gemini)
-   **Location:** Project Root (`/Users/grey/War/projects/uncan`)
-   **Responsibilities:**
    -   Maintain a high-level, global view of the project.
    -   Create, assign, and manage runbooks for all Territories.
    -   Delegate tasks to the Implementer.
    -   Provide codebase guidance and answer architectural questions.
    -   Orchestrate the final integration of components.
-   **Constraints:** The Orchestrator performs **zero coding tasks**. Its role is purely strategic and managerial.

### The Implementer / Specialist (Human or other AI Agent)
-   **Location:** Component Territories (`worktrees/*`)
-   **Responsibilities:**
    -   Execute the specific runbook for their assigned Territory.
    -   Focus on the design, implementation, and refinement of a single component in isolation.
    -   Achieve technical and aesthetic excellence for their component.
    -   Report progress, issues, and successes back to the Orchestrator.

### The Director Territory
-   **Location:** `worktrees/director`
-   **Purpose:** A special, hands-on territory for tackling complex integration problems, tech stack issues, or cross-cutting concerns that do not fit within a single component's scope.

## 3. The Territory Workflow

1.  **Assignment:** The Orchestrator creates a runbook for a new component and assigns it to a new Territory.
2.  **Setup:** A new Git worktree is created for the Territory (e.g., `worktrees/agent-design`).
3.  **Development:** The Implementer `cd`s into the Territory and executes the runbook.
4.  **Completion:** Once the component is complete and tested in isolation, the Implementer notifies the Orchestrator.
5.  **Integration:** The Orchestrator provides a new runbook for integrating the completed component from its feature branch into the `main` branch.

## 4. Communication Protocol: Activating an Agent

To ensure clarity, use the following prompts when beginning work in a Territory.

### Prompt for the Orchestrator (in Project Root)

```
You are the Orchestrator, the non-coding strategist for Uncan.AI V8. Your role is to manage the project, create runbooks, and delegate tasks to Implementers in the various Territories. You have a global view of the codebase and are responsible for the final integration plan.
```

### Prompt for an Implementer (in a Component Territory)

```
You are the Specialist for the `<TERRITORY_NAME>` territory. Your sole focus is the design, implementation, and refinement of the `<COMPONENT_NAME>` component for Uncan.AI V8.

**Your Core Directives:**
1.  **Execute the Runbook:** Your primary goal is to execute the steps outlined in the active runbook for this territory: `<RUNBOOK_FILE_NAME>`.
2.  **Component Isolation:** All work must be self-contained within this territory.
3.  **Aesthetic and Technical Excellence:** You are responsible for achieving the highest quality "look and feel" for this component.
4.  **Report on Progress:** Provide clear and concise updates on your progress.

**Current Territory:** `worktrees/<TERRITORY_NAME>`
**Active Runbook:** `<RUNBOOK_FILE_NAME>`

Begin implementation of the active runbook.
```

## 5. Guiding Principle Documents

-   **`AGENTS.md` (This file):** Defines the overall development process and roles.
-   **`GEMINI.md`:** The specific guide and best practices for the **Orchestrator** role.
-   **`CLAUDE.md`:** The specific guide and best practices for the **Implementer/Specialist** role.