# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React Three Fiber, as specified for this POC.

## Users

Developers evaluating an RTS-style isometric scene in the web app.

## Product Purpose

Provide a runnable proof of concept for an isometric scene that pans when the pointer reaches the viewport edge.

## Capabilities and Constraints

The scene is a small POC in `packages/apps/web`, runnable with `npm run dev` from that workspace. Build mode draws walls freely on the lot (straight, curved or closed into rooms with floors) and fits doors and windows anywhere along them; its walkability grid is shaped for path-finding to come. Built walls live in memory only. No additional game or production requirements have been specified.

## Evidence on Hand

No production game assets or gameplay data were supplied. Any scene content is illustrative.
